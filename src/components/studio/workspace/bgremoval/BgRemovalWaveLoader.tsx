import { useEffect, useRef, useState } from "preact/hooks";
import { cn } from "../../../../lib/utils";

// ═══════════════════════════════════════════════════════════════════
// Configuración fácil de ajustar para el efecto de onda WebGL
// ═══════════════════════════════════════════════════════════════════

export interface WaveLoaderConfig {
  /** Segundos que tarda cada onda en recorrer la imagen */
  durationSec: number;
  /** Pausa en segundos entre ondas sucesivas */
  pauseSec: number;
  /** Cantidad de puntos de la rejilla a lo ancho de la imagen */
  points: number;
  /** Intensidad de la refracción al pasar el frente de onda */
  distortion: number;
  /** Intensidad del brillo del aura y destello */
  brightness: number;
  /**
   * Tipo de onda:
   * -1 = aleatorio (cambia en cada onda)
   *  0 = mancha
   *  1 = gotas
   *  2 = barrido
   */
  mode: number;
  /** Origen de la onda cuando `randomizeOrigin` es false */
  center: [number, number];
  /** Si es true, cada onda nace en un punto aleatorio (menos repetitivo) */
  randomizeOrigin: boolean;
  /** Color principal de partículas y aura (fallback de --color-primary) */
  primaryRgb: [number, number, number];
  /** Color secundario del gradiente del aura (fallback de --color-mint-neon) */
  accentRgb: [number, number, number];
  /** Color de destello luminoso (fallback de --color-text-emerald) */
  sparkRgb: [number, number, number];
}

export const WAVE_CONFIG: WaveLoaderConfig = {
  durationSec: 2.8,
  pauseSec: 0.35,
  points: 44,
  distortion: 0.012,
  brightness: 0.65,
  mode: -1,
  center: [0.5, 0.5],
  randomizeOrigin: true,
  primaryRgb: [61 / 255, 187 / 255, 154 / 255], // #3DBB9A (--color-primary)
  accentRgb: [45 / 255, 212 / 255, 191 / 255], // #2DD4BF (--color-mint-neon)
  sparkRgb: [209 / 255, 247 / 255, 227 / 255], // #D1F7E3 (--color-text-emerald)
};

// ── Shaders WebGL ─────────────────────────────────────────────────

const VERTEX_SHADER = `
attribute vec2 p;
varying vec2 uv;
void main() {
  uv = vec2(p.x * .5 + .5, .5 - p.y * .5);
  gl_Position = vec4(p, 0., 1.);
}`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 uv;

uniform sampler2D img;
uniform vec2 centro, escala;
uniform float prog, aspecto, puntos, dist, brillo, modo, semilla;
uniform vec3 uPrimary, uAccent, uSpark;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y
  );
}

void main() {
  vec2 asp = vec2(1., 1. / aspecto); // mantiene círculos redondos
  vec2 p = uv * asp;
  vec2 c = centro * asp;
  vec2 d = p - c;
  float r = length(d);

  float vivo = step(.0001, prog) * (1. - smoothstep(.85, 1., prog));
  float avance = 1. - pow(1. - prog, 1.5);

  // Ruido que deforma el frente: cada semilla da una forma distinta
  vec2 np = p * 3.5 + semilla * 17.;
  float n = (ruido(np + prog * 1.5) - .5) + .5 * (ruido(np * 2.3 - prog * 2.) - .5);

  vec2 dir = d / max(r, .0001);
  float anillo = 0.;
  float estela = 0.;

  if (modo < .5) {
    // MANCHA: crece con forma irregular
    float x = r + n * .45 - avance * (length(max(centro, 1. - centro) * asp) + .35);
    anillo = exp(-x * x / .008);
    estela = smoothstep(-.6, -.03, x) * (1. - smoothstep(0., .1, x));
  } else if (modo < 1.5) {
    // GOTAS: varios focos con retrasos distintos
    for (int i = 0; i < 6; i++) {
      float k = float(i);
      vec2 o = k < .5 ? c : vec2(hash(vec2(k, semilla)), hash(vec2(semilla, k + 7.))) * asp;
      float t = clamp((prog - k * .09) / .5, 0., 1.);
      vec2 v = p - o;
      float x = length(v) + n * .09 - t * .65;
      float a = exp(-x * x / .0028) * step(.001, t) * (1. - t);
      if (a > anillo) {
        anillo = a;
        dir = v / max(length(v), .0001);
      }
      estela += (1. - smoothstep(t * .65 - .12, t * .65, length(v) + n * .09)) * (1. - t) * .35;
    }
    anillo = min(anillo * 1.6, 1.);
    estela = min(estela, 1.);
  } else {
    // BARRIDO: cortina ondulada en un ángulo al azar
    float ang = semilla * 6.2831;
    dir = vec2(cos(ang), sin(ang));
    float alcance = .5 * (abs(dir.x) * asp.x + abs(dir.y) * asp.y);
    float x = dot(p - .5 * asp, dir) + n * .38 - mix(-alcance - .35, alcance + .6, prog);
    anillo = exp(-x * x / .008);
    estela = smoothstep(-.55, -.03, x) * (1. - smoothstep(0., .1, x));
  }

  anillo *= vivo;
  estela *= vivo;

  float x = r - avance; // fase de la deformación

  // Refracción: el contenido se deforma al pasar la onda
  vec2 off = dir * sin(x * 26. + n * 8.) * anillo * dist / asp;
  vec2 st = (uv - off - .5) * escala + .5;
  vec2 ab = dir * anillo * .004; // separación de color sutil

  vec4 tR = texture2D(img, st + ab);
  vec4 tG = texture2D(img, st);
  vec4 tB = texture2D(img, st - ab);
  vec3 col = vec3(tR.r * tR.a, tG.g * tG.a, tB.b * tB.a);
  float texA = (tR.a + tG.a + tB.a) / 3.0;

  // Aura: destello general + halo usando primary y accent del tema
  float pulso = smoothstep(0., .28, prog) * (1. - smoothstep(.28, .72, prog));
  vec3 aura = mix(uPrimary, uAccent, smoothstep(.2, .9, uv.x + .2 * sin(uv.y * 6. + prog * 8.)));
  col *= 1. + (pulso * .75 + anillo * .55) * brillo;
  col += aura * (anillo * .30 + estela * .10 + pulso * .16) * brillo;
  col = mix(col, aura, anillo * .12 * brillo * texA);

  // Chispa inicial en el centro (solo en la mancha)
  vec3 sparkCol = mix(uPrimary, uSpark, .55);
  col += sparkCol * .6 * exp(-r * r / .016) * step(modo, .5)
       * (1. - smoothstep(.04, .3, prog)) * smoothstep(0., .04, prog) * brillo;

  // Rejilla de partículas en color primary, empujada por la onda
  vec2 q = (uv * asp + dir * anillo * .018) * puntos;
  vec2 celda = fract(q) - .5;
  float fuerza = clamp(anillo + estela * .65, 0., 1.);
  float azar = hash(floor(q) + semilla);
  float radio = .04 + .17 * fuerza * (.55 + .9 * azar); // tamaños al azar
  float punto = (1. - smoothstep(radio - .07, radio + .07, length(celda))) * smoothstep(0., .25, fuerza);
  float titila = .75 + .25 * sin(prog * 40. + azar * 6.28);

  float dotMask = punto * titila * (.35 + .65 * fuerza);
  vec3 particleCol = mix(uSpark, uPrimary, .35);
  col = mix(col, particleCol, dotMask * .8 * texA) + particleCol * dotMask * (.2 + .55 * (1. - texA));

  float outA = clamp(max(texA, max(col.r, max(col.g, col.b))), 0., 1.);
  gl_FragColor = vec4(col, outA);
}`;

// ── Helpers ───────────────────────────────────────────────────────

function resolveCssHexColor(
  varName: string,
  fallback: [number, number, number]
): [number, number, number] {
  if (typeof window === "undefined") return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!raw) return fallback;

  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    return [r, g, b];
  }

  const rgbMatch = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(raw);
  if (rgbMatch) {
    return [
      Math.min(1, Number(rgbMatch[1]) / 255),
      Math.min(1, Number(rgbMatch[2]) / 255),
      Math.min(1, Number(rgbMatch[3]) / 255),
    ];
  }

  return fallback;
}

async function decodeImageToCanvas(
  maxSideLimit: number,
  imageFile?: File,
  imageSrc?: string
): Promise<HTMLCanvasElement | null> {
  let source: CanvasImageSource | null = null;
  let naturalW = 0;
  let naturalH = 0;
  let bitmap: ImageBitmap | null = null;

  if (imageSrc) {
    try {
      const img = new Image();
      if (!imageSrc.startsWith("blob:") && !imageSrc.startsWith("data:")) {
        img.crossOrigin = "anonymous";
      }
      img.src = imageSrc;
      await img.decode();
      source = img;
      naturalW = img.naturalWidth || img.width;
      naturalH = img.naturalHeight || img.height;
    } catch {
      source = null;
    }
  }

  if (!source && imageFile && typeof createImageBitmap === "function") {
    try {
      bitmap = await createImageBitmap(imageFile);
      source = bitmap;
      naturalW = bitmap.width;
      naturalH = bitmap.height;
    } catch {
      bitmap = null;
    }
  }

  if (!source || naturalW <= 0 || naturalH <= 0) {
    bitmap?.close();
    return null;
  }

  const scale = Math.min(1, maxSideLimit / Math.max(naturalW, naturalH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(naturalW * scale));
  canvas.height = Math.max(1, Math.round(naturalH * scale));

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap?.close();
    return null;
  }

  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  bitmap?.close();
  return canvas;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("No se pudo crear el shader WebGL");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || "Error compilando shader";
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

// ── Component ─────────────────────────────────────────────────────

export interface BgRemovalWaveLoaderProps {
  /** URL de previsualización de la imagen que se está procesando */
  imageSrc?: string;
  /** Archivo original de la imagen (opcional, acelera decodificación) */
  imageFile?: File;
  /** Sobreescrituras opcionales sobre WAVE_CONFIG */
  config?: Partial<WaveLoaderConfig>;
  class?: string;
}

export function BgRemovalWaveLoader({
  imageSrc,
  imageFile,
  config,
  class: className,
}: BgRemovalWaveLoaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const cfg: WaveLoaderConfig = {
    ...WAVE_CONFIG,
    ...config,
  };

  const primaryKey = config?.primaryRgb?.join(",") ?? "";
  const accentKey = config?.accentRgb?.join(",") ?? "";
  const sparkKey = config?.sparkRgb?.join(",") ?? "";

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || (!imageSrc && !imageFile)) return;

    setWebglReady(false);
    setWebglFailed(false);

    const gl =
      (canvas.getContext("webgl", { antialias: false, alpha: true }) as WebGLRenderingContext | null) ||
      (canvas.getContext("experimental-webgl", { antialias: false, alpha: true }) as WebGLRenderingContext | null);

    if (!gl) {
      setWebglFailed(true);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let pauseTimer: ReturnType<typeof setTimeout> | null = null;
    let resizeObserver: ResizeObserver | null = null;

    let program: WebGLProgram | null = null;
    let vs: WebGLShader | null = null;
    let fs: WebGLShader | null = null;
    let buffer: WebGLBuffer | null = null;
    let texture: WebGLTexture | null = null;

    const cleanupResources = () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (pauseTimer !== null) {
        clearTimeout(pauseTimer);
        pauseTimer = null;
      }
      resizeObserver?.disconnect();
      if (texture) gl.deleteTexture(texture);
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
    };

    try {
      vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      program = gl.createProgram();
      if (!program) throw new Error("No se pudo crear el programa WebGL");

      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || "Error enlazando programa WebGL");
      }
      gl.useProgram(program);

      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW
      );
      const posLoc = gl.getAttribLocation(program, "p");
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      const uniform = (name: string) => gl.getUniformLocation(program!, name);
      const uCentro = uniform("centro");
      const uEscala = uniform("escala");
      const uProg = uniform("prog");
      const uAspecto = uniform("aspecto");
      const uModo = uniform("modo");
      const uSemilla = uniform("semilla");

      const primaryRgb = config?.primaryRgb ?? resolveCssHexColor("--color-primary", cfg.primaryRgb);
      const accentRgb = config?.accentRgb ?? resolveCssHexColor("--color-mint-neon", cfg.accentRgb);
      const sparkRgb = config?.sparkRgb ?? resolveCssHexColor("--color-text-emerald", cfg.sparkRgb);

      gl.uniform1f(uniform("puntos"), cfg.points);
      gl.uniform1f(uniform("dist"), cfg.distortion);
      gl.uniform1f(uniform("brillo"), cfg.brightness);
      gl.uniform3fv(uniform("uPrimary"), primaryRgb);
      gl.uniform3fv(uniform("uAccent"), accentRgb);
      gl.uniform3fv(uniform("uSpark"), sparkRgb);

      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

      let centro: [number, number] = [...cfg.center];
      let startTime: number | null = null;
      let imgAsp = 1;
      let hasTexture = false;
      let lastProg = 0;
      let modo = cfg.mode >= 0 ? cfg.mode : Math.floor(Math.random() * 3);
      let semilla = Math.random();
      let waveDur = cfg.durationSec;

      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const syncCanvasDisplaySize = () => {
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        if (cw <= 0 || ch <= 0 || imgAsp <= 0) return;

        let dispW: number;
        let dispH: number;
        if (cw / ch > imgAsp) {
          dispH = ch;
          dispW = Math.round(ch * imgAsp);
        } else {
          dispW = cw;
          dispH = Math.round(cw / imgAsp);
        }

        canvas.style.width = `${Math.max(1, dispW)}px`;
        canvas.style.height = `${Math.max(1, dispH)}px`;
      };

      const draw = (prog: number) => {
        if (cancelled || !hasTexture) return;
        lastProg = prog;

        syncCanvasDisplaySize();

        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
        const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }

        gl.viewport(0, 0, w, h);
        const asp = w / h;
        gl.uniform2f(uEscala, Math.min(1, asp / imgAsp), Math.min(1, imgAsp / asp));
        gl.uniform2f(uCentro, centro[0], centro[1]);
        gl.uniform1f(uAspecto, asp);
        gl.uniform1f(uProg, prog);
        gl.uniform1f(uModo, modo);
        gl.uniform1f(uSemilla, semilla);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      const step = (timestamp: number) => {
        if (cancelled) return;
        startTime ??= timestamp;
        const prog = Math.min((timestamp - startTime) / (waveDur * 1000), 1);
        draw(prog);

        if (prog < 1) {
          rafId = requestAnimationFrame(step);
        } else if (!reducedMotion) {
          // Pausa ligeramente variable para que no se sienta repetitivo
          const wait = (cfg.pauseSec + Math.random() * 0.2) * 1000;
          pauseTimer = setTimeout(() => {
            launch();
          }, wait);
        }
      };

      const launch = (x?: number, y?: number) => {
        if (cancelled) return;
        cancelAnimationFrame(rafId);
        if (pauseTimer !== null) {
          clearTimeout(pauseTimer);
          pauseTimer = null;
        }

        const originX =
          x ?? (cfg.randomizeOrigin ? 0.15 + Math.random() * 0.7 : cfg.center[0]);
        const originY =
          y ?? (cfg.randomizeOrigin ? 0.15 + Math.random() * 0.7 : cfg.center[1]);
        centro = [
          Math.max(0, Math.min(1, originX)),
          Math.max(0, Math.min(1, originY)),
        ];

        // Patrón aleatorio distinto al anterior (evita repeticiones seguidas)
        modo =
          cfg.mode >= 0
            ? cfg.mode
            : (modo + 1 + Math.floor(Math.random() * 2)) % 3;
        semilla = Math.random();
        waveDur = cfg.durationSec * (0.9 + Math.random() * 0.25);

        startTime = null;
        rafId = requestAnimationFrame(step);
      };

      const handlePointerDown = (e: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        launch(x, y);
      };

      canvas.addEventListener("pointerdown", handlePointerDown);

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          draw(reducedMotion ? 0.38 : lastProg);
        });
        resizeObserver.observe(container);
      }

      const maxTex = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048);
      void decodeImageToCanvas(maxTex, imageFile, imageSrc)
        .then((offscreen) => {
          if (cancelled) return;
          if (!offscreen) {
            setWebglFailed(true);
            return;
          }

          imgAsp = offscreen.width / offscreen.height;
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, offscreen);
          hasTexture = true;
          setWebglReady(true);

          if (reducedMotion) {
            draw(0.38);
          } else {
            draw(0);
            launch();
          }
        })
        .catch(() => {
          if (!cancelled) setWebglFailed(true);
        });

      return () => {
        canvas.removeEventListener("pointerdown", handlePointerDown);
        cleanupResources();
      };
    } catch {
      setWebglFailed(true);
      cleanupResources();
    }
  }, [
    imageSrc,
    imageFile,
    cfg.durationSec,
    cfg.pauseSec,
    cfg.points,
    cfg.distortion,
    cfg.brightness,
    cfg.mode,
    cfg.randomizeOrigin,
    cfg.center[0],
    cfg.center[1],
    primaryKey,
    accentKey,
    sparkKey,
  ]);

  return (
    <div
      ref={containerRef}
      class={cn(
        "absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none select-none",
        className
      )}
    >
      {/* Canvas WebGL exactamente sobre la imagen (o fallback CSS si WebGL falla) */}
      {!webglFailed ? (
        <canvas
          ref={canvasRef}
          class={cn(
            "block pointer-events-none cursor-progress transition-opacity duration-150",
            webglReady ? "opacity-100" : "opacity-0"
          )}
          aria-label="Recortando fondo con IA. Onda de partículas desde el centro de la imagen."
        />
      ) : (
        <div class="relative flex items-center justify-center w-full h-full pointer-events-none">
          {imageSrc && (
            <img
              src={imageSrc}
              alt="Procesando imagen"
              class="w-full h-full object-contain opacity-85"
              draggable={false}
            />
          )}
          <div class="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span class="size-24 rounded-full border-2 border-primary/70 animate-ping" />
          </div>
        </div>
      )}
    </div>
  );
}

export default BgRemovalWaveLoader;
