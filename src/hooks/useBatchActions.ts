import {
  compressorSettings,
  batchSettings,
  batchProgress,
  batchProcessedFiles,
  batchStartTime,
  batchSoundEnabled,
  setItemStatus,
  setItemResult,
  hasItemResult,
  getAllResults,
  rollbackProcessingItems,
  prepareResumeBatch,
  resetAllItemsForRestart,
} from "../lib/stores/index";
import { uploadedImages, imageCount } from "../lib/stores/uploadedImagesStore";
import { compressBatchImages, cancelBatchProcessing } from "../services/imageCompressor";
import { downloadFilesAsZip } from "../utils/zip";
import { generateBatchFilename } from "../utils/naming";
import { playCompletionChime } from "../utils/sound";
import { toast } from "../lib/toastStore";

export function useBatchActions() {
  const settings = compressorSettings.value;
  const bSettings = batchSettings.value;
  const count = imageCount.value;
  const progress = batchProgress.value;
  const processedFiles = batchProcessedFiles.value;
  const images = uploadedImages.value;

  const allCurrentResults = getAllResults();
  const alreadyProcessedCount = allCurrentResults.length;
  const pendingCount = images.length - alreadyProcessedCount;
  const hasPartialResults = alreadyProcessedCount > 0 && pendingCount > 0;

  const handleStartBatch = async (restartAll = false) => {
    if (images.length === 0) {
      toast.error("No hay imágenes cargadas para procesar");
      return;
    }

    if (restartAll) {
      resetAllItemsForRestart(images.map((img) => img.id));
      batchProcessedFiles.value = [];
    } else {
      prepareResumeBatch(images.map((img) => img.id));
    }

    const itemsToProcess = restartAll
      ? images.map((img) => ({ id: img.id, file: img.file }))
      : images
          .filter((img) => !hasItemResult(img.id))
          .map((img) => ({ id: img.id, file: img.file }));

    if (itemsToProcess.length === 0) {
      toast.success("Todas las imágenes ya han sido procesadas");
      return;
    }

    const baseProcessedCount = restartAll ? 0 : alreadyProcessedCount;
    batchStartTime.value = performance.now();
    batchProgress.value = {
      processed: baseProcessedCount,
      total: images.length,
      isProcessing: true,
      isComplete: false,
    };

    try {
      await compressBatchImages(
        itemsToProcess,
        settings,
        // Called immediately when a worker starts working on this item
        (itemId) => {
          setItemStatus(itemId, "processing");
        },
        // Called when a worker finishes this item
        (itemId, localProcessed, _localTotal, lastRes) => {
          const currentTotalProcessed = baseProcessedCount + localProcessed;
          batchProgress.value = {
            processed: currentTotalProcessed,
            total: images.length,
            isProcessing: true,
            isComplete: false,
          };
          if (lastRes) {
            setItemResult(itemId, lastRes);
            setItemStatus(itemId, "done");
          } else {
            setItemStatus(itemId, "error");
          }
        }
      );

      // Store all processed results ready for zipping
      const allResults = getAllResults();
      batchProcessedFiles.value = allResults;
      const isAllDone = allResults.length >= images.length;

      batchProgress.value = {
        processed: allResults.length,
        total: images.length,
        isProcessing: false,
        isComplete: isAllDone,
      };

      if (isAllDone && batchSoundEnabled.value) {
        playCompletionChime();
      }

      if (isAllDone) {
        toast.success(
          `¡${allResults.length} imágenes procesadas con éxito! Haz clic en "Descargar ZIP" cuando quieras.`
        );
      }
    } catch (err: any) {
      console.error("[useBatchActions] Error processing batch:", err);
      toast.error("Error durante el procesamiento por lotes");
      batchProgress.value = {
        ...batchProgress.value,
        isProcessing: false,
      };
    }
  };

  const handleCancelBatch = () => {
    cancelBatchProcessing();
    rollbackProcessingItems();

    batchProgress.value = {
      ...batchProgress.value,
      isProcessing: false,
      isComplete: false,
    };
    toast.info("Procesamiento detenido. Las tareas en curso volvieron a la cola.");
  };

  const handleDownloadZip = async () => {
    if (processedFiles.length === 0) {
      toast.error("No hay archivos procesados para descargar");
      return;
    }

    try {
      const imageNameById = new Map(images.map((img) => [img.id, img.name]));
      const targetFormat = settings.format === "original" ? "webp" : settings.format;

      function* generateZipStream() {
        for (const item of processedFiles) {
          const originalName = imageNameById.get(item.id) || item.file.name;
          const finalName = generateBatchFilename(
            originalName,
            targetFormat,
            bSettings.rename
          );

          yield {
            name: finalName,
            input: item.file,
            lastModified: new Date(),
          };
        }
      }

      const zipName = bSettings.zipFilename || "pixminify-batch";
      toast.info("Generando archivo ZIP en streaming...", 2000);
      await downloadFilesAsZip(generateZipStream(), zipName);
      toast.success("¡Descarga de ZIP iniciada!");
    } catch (err: any) {
      console.error("[useBatchActions] Error generating zip:", err);
      toast.error("Error al empaquetar el archivo ZIP");
    }
  };

  return {
    progress,
    count,
    pendingCount,
    hasPartialResults,
    handleStartBatch,
    handleCancelBatch,
    handleDownloadZip,
  };
}
