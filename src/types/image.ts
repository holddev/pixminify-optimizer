export interface UploadedImage {
  id: string;
  file: File;
  previewUrl: string;
  thumbnailUrl: string;
  name: string;
  size: number;
  type: string;
  naturalWidth: number;
  naturalHeight: number;
}
