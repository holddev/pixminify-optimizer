import { useState, useMemo } from "preact/hooks";
import { CopyIcon, CheckIcon } from "lucide-preact";
import Button from "./Button";
import { toast } from "../../lib/toastStore";
import { cn } from "../../lib/utils";

export type CodeLanguage = "html" | "json" | "ts";

interface CodeBlockProps {
  code: string;
  language?: CodeLanguage;
  filename?: string;
  showLineNumbers?: boolean;
  class?: string;
  className?: string;
}

/**
 * Highlights a single line of HTML into styled JSX spans.
 */
function highlightHtmlLine(line: string) {
  const trimmed = line.trim();

  // HTML Comment
  if (trimmed.startsWith("<!--")) {
    return <span class="text-slate-500 italic font-mono">{line}</span>;
  }

  // Empty line
  if (!trimmed) {
    return <span>&nbsp;</span>;
  }

  // Tokenize HTML tags and attributes
  // e.g. <link rel="icon" href="/favicon.ico" sizes="any">
  const tagMatch = line.match(/^(\s*<)([a-zA-Z0-9]+)([\s\S]*?)(\/?>)$/);
  if (tagMatch) {
    const [, openBracket, tagName, attrsStr, closeBracket] = tagMatch;

    // Parse attributes: attrName="attrValue"
    const attrRegex = /([a-zA-Z0-9_-]+)(=)("[^"]*"|'[^']*')/g;
    const tokens = [];
    let lastIndex = 0;
    let match;

    while ((match = attrRegex.exec(attrsStr)) !== null) {
      if (match.index > lastIndex) {
        tokens.push(attrsStr.slice(lastIndex, match.index));
      }
      const [, attrName, equals, attrValue] = match;
      tokens.push(
        <span key={match.index}>
          <span class="text-amber-300/90">{attrName}</span>
          <span class="text-slate-400">{equals}</span>
          <span class="text-emerald-300">{attrValue}</span>
        </span>
      );
      lastIndex = attrRegex.lastIndex;
    }

    if (lastIndex < attrsStr.length) {
      tokens.push(attrsStr.slice(lastIndex));
    }

    return (
      <span>
        <span class="text-slate-400">{openBracket}</span>
        <span class="text-rose-400 font-semibold">{tagName}</span>
        {tokens}
        <span class="text-slate-400">{closeBracket}</span>
      </span>
    );
  }

  return <span class="text-slate-300">{line}</span>;
}

/**
 * Highlights a single line of JSON into styled JSX spans.
 */
function highlightJsonLine(line: string) {
  const trimmed = line.trim();
  if (!trimmed) return <span>&nbsp;</span>;

  // Key-value pair e.g. "name": "Mi Aplicación", or "icons": [
  const kvMatch = line.match(/^(\s*)("([^"]+)")(\s*:\s*)([\s\S]*)$/);
  if (kvMatch) {
    const [, indent, , keyName, colon, valuePart] = kvMatch;

    // Value can be string, number, boolean, or bracket
    let renderedValue = <span class="text-slate-300">{valuePart}</span>;

    const trimmedVal = valuePart.trim();
    if (trimmedVal.startsWith('"')) {
      // String value
      const strMatch = valuePart.match(/^(\s*)(".*?")(.*)$/);
      if (strMatch) {
        renderedValue = (
          <span>
            {strMatch[1]}
            <span class="text-emerald-300">{strMatch[2]}</span>
            <span class="text-slate-400">{strMatch[3]}</span>
          </span>
        );
      }
    } else if (/^\d+/.test(trimmedVal)) {
      // Number
      renderedValue = <span class="text-amber-300 font-bold">{valuePart}</span>;
    } else if (trimmedVal.startsWith("true") || trimmedVal.startsWith("false")) {
      // Boolean
      renderedValue = <span class="text-purple-400 font-bold">{valuePart}</span>;
    }

    return (
      <span>
        <span>{indent}</span>
        <span class="text-cyan-300 font-medium">"{keyName}"</span>
        <span class="text-slate-500">{colon}</span>
        {renderedValue}
      </span>
    );
  }

  // Structural characters { } [ ]
  return <span class="text-slate-400">{line}</span>;
}

/**
 * Highlights a single line of TypeScript (e.g. Next.js metadata config).
 */
function highlightTsLine(line: string) {
  const trimmed = line.trim();
  if (!trimmed) return <span>&nbsp;</span>;
  if (trimmed.startsWith("//")) {
    return <span class="text-slate-500 italic font-mono">{line}</span>;
  }

  const tokenRegex =
    /("[^"]*"|'[^']*')|\b(import|type|from|export|const)\b|\b([a-zA-Z_][a-zA-Z0-9_]*)(?=\s*:)/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={`t-${lastIndex}`} class="text-slate-300">
          {line.slice(lastIndex, match.index)}
        </span>
      );
    }

    if (match[1]) {
      parts.push(
        <span key={match.index} class="text-emerald-300">
          {match[1]}
        </span>
      );
    } else if (match[2]) {
      parts.push(
        <span key={match.index} class="text-purple-400 font-semibold">
          {match[2]}
        </span>
      );
    } else if (match[3]) {
      parts.push(
        <span key={match.index} class="text-cyan-300 font-medium">
          {match[3]}
        </span>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(
      <span key={`e-${lastIndex}`} class="text-slate-300">
        {line.slice(lastIndex)}
      </span>
    );
  }

  return <span>{parts}</span>;
}

export function CodeBlock({
  code,
  language = "html",
  filename,
  showLineNumbers = true,
  class: classProp,
  className,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => code.split("\n"), [code]);
  const highlightedLines = useMemo(() => {
    return lines.map((line) => {
      if (language === "html") return highlightHtmlLine(line);
      if (language === "ts") return highlightTsLine(line);
      return highlightJsonLine(line);
    });
  }, [lines, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success(
        language === "json"
          ? "Manifest JSON copiado"
          : "Snippet copiado al portapapeles"
      );
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No se pudo copiar el código");
    }
  };

  return (
    <div
      class={cn(
        "rounded-xl bg-[#090d14] border border-white/10 overflow-hidden flex flex-col font-mono text-[11px] shadow-2xl relative group",
        className,
        classProp
      )}
    >
      {/* Code Header Bar */}
      <div class="px-3 py-2 bg-[#0d121c] border-b border-white/5 flex items-center justify-between select-none">
        <div class="flex items-center gap-2">
          {/* Traffic light dots */}
          <div class="flex items-center gap-1.5 opacity-70">
            <span class="size-2 rounded-full bg-[#ff5f56]" />
            <span class="size-2 rounded-full bg-[#ffbd2e]" />
            <span class="size-2 rounded-full bg-[#27c93f]" />
          </div>

          {filename && (
            <span class="text-[10px] text-editorial/70 font-mono tracking-wider ml-1">
              {filename}
            </span>
          )}
        </div>

        {/* Copy Action */}
        <Button
          variant="soft"
          color={copied ? "primary" : "editorial"}
          class="text-[10px] font-mono gap-1.5 py-0.5 px-2 h-auto"
          onClick={handleCopy}
          title="Copiar código al portapapeles"
        >
          {copied ? (
            <>
              <CheckIcon class="size-3 text-primary" />
              <span class="text-primary font-bold">Copiado</span>
            </>
          ) : (
            <>
              <CopyIcon class="size-3" />
              <span>Copiar</span>
            </>
          )}
        </Button>
      </div>

      {/* Code Viewport with Line Numbers */}
      <div class="p-3 overflow-x-auto custom-scrollbar leading-relaxed select-all flex-1 min-h-[120px]">
        <table class="w-full border-collapse">
          <tbody>
            {lines.map((_line, idx) => (
              <tr key={idx} class="hover:bg-white/[0.02] transition-colors">
                {showLineNumbers && (
                  <td class="pr-3 text-right text-slate-600 select-none tabular-nums font-mono text-[10px] w-6 shrink-0 align-top opacity-60">
                    {idx + 1}
                  </td>
                )}
                <td class="whitespace-pre font-mono pl-1 align-top">
                  {highlightedLines[idx]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default CodeBlock;
