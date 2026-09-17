import { useCallback } from "preact/hooks";
import {
  uploadedImages,
  hasImages,
  imageCount,
  addImages,
  clearAllImages,
  removeImage,
} from "../../lib/stores/uploadedImagesStore";
import { toast } from "../../lib/toastStore";
import { DropzoneArea } from "./DropzoneArea";
import { UploadQueue } from "./UploadQueue";
import { SectionHeader } from "../ui/SectionHeader";

const ACCEPTED_MIME_TYPES =
  "image/jpeg,image/png,image/webp,image/avif,image/heic,image/tiff,image/svg+xml";
const ALLOWED_EXTENSIONS = ["JPG", "PNG", "WebP", "AVIF", "HEIC", "TIFF", "SVG"];

export default function MultipleUpload() {
  const images = uploadedImages.value;
  const count = imageCount.value;
  const hasAny = hasImages.value;

  const isValidImage = (file: File): boolean => {
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (ALLOWED_EXTENSIONS.map((e) => e.toLowerCase()).includes(ext)) {
      return true;
    }
    if (file.type && ACCEPTED_MIME_TYPES.includes(file.type.toLowerCase())) {
      return true;
    }
    return false;
  };

  const handleFiles = useCallback((files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    const validFiles = list.filter(isValidImage);
    const rejectedCount = list.length - validFiles.length;

    if (validFiles.length > 0) {
      addImages(validFiles);
      toast.success(
        `${validFiles.length} ${validFiles.length === 1 ? "imagen agregada" : "imágenes agregadas"
        } con éxito.`
      );
    }

    if (rejectedCount > 0) {
      toast.error(
        `${rejectedCount} ${rejectedCount === 1 ? "archivo no compatible" : "archivos no compatibles"
        }`
      );
    }
  }, []);

  const handleClear = () => {
    if (count > 0) {
      clearAllImages();
      toast.info("Cola de imágenes limpiada.");
    } else {
      toast.info("No hay imágenes en la cola para limpiar.");
    }
  };

  const goToStudio = () => {
    import("astro:transitions/client").then(({ navigate }) => {
      navigate("/studio");
    });
  };

  return (
    <div class="w-full  flex flex-col gap-8 max-w-6xl mx-auto">
      {/* ── Encabezado Modular de Sección ── */}
      <SectionHeader
        title="Carga y Optimización"
        subtitle="Arrastra tus fotos en lote o pega directamente desde el portapapeles. Procesamiento instantáneo en tu CPU/GPU local: sin esperas en la nube, sin límites de peso y con privacidad 100% garantizada."
      />

      {/* ── Grid Modular: Dropzone (Izq) + Cola de Imágenes (Der) ── */}
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 items-stretch w-full">
        {/* Columna 1: Zona de Arrastre e Ingestión */}
        <div class="w-full lg:col-span-2">
          <DropzoneArea onFilesSelected={handleFiles} />
        </div>

        {/* Columna 2: Cola de Imágenes y CTA Studio */}
        <div class="w-full lg:col-span-1">
          <UploadQueue
            images={images}
            count={count}
            hasAny={hasAny}
            onClear={handleClear}
            onRemove={removeImage}
            onGoToStudio={goToStudio}
          />
        </div>
      </div>
    </div>
  );
}
