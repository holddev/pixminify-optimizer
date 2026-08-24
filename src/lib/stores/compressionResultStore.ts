import { signal } from "@preact/signals";
import type { CompressionResultState } from "../../types";

// Compression result store for single image compression.
export const currentCompressionResult = signal<CompressionResultState | null>(null);
export const isCompressing = signal(false);
