import { Button } from "../../../ui/Button";
import type { BatchProgressState } from "../../../../types";
import {
  PackageIcon,
  DownloadIcon,
  RefreshCwIcon,
  PlayIcon,
  PauseIcon,
} from "lucide-preact";

interface BatchActionButtonsProps {
  progress: BatchProgressState;
  count: number;
  pendingCount: number;
  hasPartialResults: boolean;
  onStartBatch: (restartAll?: boolean) => void;
  onCancelBatch: () => void;
  onDownloadZip: () => void;
}

export function BatchActionButtons({
  progress,
  count,
  pendingCount,
  hasPartialResults,
  onStartBatch,
  onCancelBatch,
  onDownloadZip,
}: BatchActionButtonsProps) {
  const isProcessing = progress.isProcessing;
  const isComplete = progress.isComplete || (count > 0 && pendingCount === 0);

  // Dynamic values for main button
  const mainButtonColor = isProcessing ? "destructive" : "primary";
  const mainButtonDisabled = count === 0;

  const handleMainClick = () => {
    if (isProcessing) {
      onCancelBatch();
    } else if (isComplete) {
      onDownloadZip();
    } else if (hasPartialResults) {
      onStartBatch(false);
    } else {
      onStartBatch(true);
    }
  };

  const getMainIcon = () => {
    if (isProcessing) return <PauseIcon class="size-4.5 fill-current" />;
    if (isComplete) return <DownloadIcon class="size-4.5" />;
    if (hasPartialResults) return <PlayIcon class="size-4.5 fill-current" />;
    return <PackageIcon class="size-4.5" />;
  };

  const getMainLabel = () => {
    if (isProcessing) return `Detener (${progress.processed}/${progress.total})`;
    if (isComplete) return "Descargar ZIP";
    if (hasPartialResults) return `Continuar (${pendingCount})`;
    return `Procesar (${count})`;
  };

  const getMainTitle = () => {
    if (isProcessing) return "Detener procesamiento";
    if (isComplete) return "Descargar archivo ZIP con todas las imágenes";
    if (hasPartialResults) return `Continuar con las ${pendingCount} imágenes restantes`;
    return count === 0 ? "Agrega imágenes para procesar" : "Iniciar procesamiento";
  };

  const canRestart = !isProcessing && (isComplete || hasPartialResults);

  return (
    <div class="flex items-center gap-2">
      {/* Procesar / Continuar / Descargar / Detener */}
      <Button
        type="button"
        onClick={handleMainClick}
        disabled={mainButtonDisabled}
        variant="fill"
        fillDirection="center"
        color={mainButtonColor}
        class="p-2.5 shrink-0 font-mono"
        title={getMainTitle()}
      >
        {getMainIcon()}
        <span>{getMainLabel()}</span>
      </Button>

      {/* Button restart */}
      {canRestart && (
        <Button
          type="button"
          onClick={() => onStartBatch(true)}
          variant="solid"
          color="warning"
          class="shrink-0 p-2.5"
          title="Volver a Procesar Lote Completo"
        >
          <RefreshCwIcon class="size-4.5" />
        </Button>
      )}
    </div>
  );
}

export default BatchActionButtons;
