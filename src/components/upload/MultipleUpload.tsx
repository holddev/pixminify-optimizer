import { useCallback } from "preact/hooks";
import {
  uploadedImages,
  hasImages,
  imageCount,
  addImages,
} from "../../lib/imageStore";
import { toast } from "../../lib/toastStore";
import { DropzoneArea } from "./DropzoneArea";
import { UploadSummary } from "./UploadSummary";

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
        `${rejectedCount} ${rejectedCount === 1
          ? "archivo no es compatible"
          : "archivos no son compatibles"
        }`
      );
    }
  }, []);

  const goToStudio = () => {
    import("astro:transitions/client").then(({ navigate }) => {
      navigate("/studio");
    });
  };

  return (
    <div id="dropzone-content" class="py-16 lg:py-20">
      {/* Section heading */}
      <div class="flex flex-col gap-4 mb-8">
        <div class="h-0.5 w-12 bg-linear-to-r from-teal-cyan via-emerald-main to-mint-neon rounded-full" />
        <h2 class="font-display font-bold text-3xl md:text-4xl lg:text-5xl text-gradient-emerald">
          Carga Instantánea
        </h2>
        <p class="text-text-secondary text-base md:text-lg max-w-xl leading-relaxed">
          Arrastra tus imágenes y observa su transformación. Todo ocurre
          localmente en tu cliente: sin esperas, sin cargas a la nube y con
          privacidad absoluta.
        </p>
      </div>

      {/* Main Dropzone Area */}
      <DropzoneArea onFilesSelected={handleFiles} />

      {/* Security note */}
      <p class="text-text-muted text-xs mt-3 flex items-center gap-1.5">
        Los archivos se procesan 100% en tu navegador. Ninguna
        imagen se sube a ningún servidor.
      </p>

      {/* Uploaded images thumbnail grid & CTA summary */}
      {hasAny && (
        <UploadSummary
          images={images}
          count={count}
          onGoToStudio={goToStudio}
        />
      )}
    </div>
  );
}
