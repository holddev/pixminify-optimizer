export interface IcoFrame {
  width: number;
  height: number;
  pngBuffer: Uint8Array;
}

/**
 * Encodes multiple PNG image buffers into a true standard multi-resolution .ico file.
 * Compatible with Windows Vista+, Chrome, Safari, Firefox, Edge, and macOS.
 */
export function encodeIco(frames: IcoFrame[]): Uint8Array {
  if (frames.length === 0) {
    throw new Error("encodeIco requires at least one frame");
  }

  const numImages = frames.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const dirSize = headerSize + numImages * dirEntrySize;

  // Calculate total file size and offsets
  let totalDataSize = 0;
  for (const frame of frames) {
    totalDataSize += frame.pngBuffer.byteLength;
  }

  const icoBuffer = new Uint8Array(dirSize + totalDataSize);
  const dataView = new DataView(icoBuffer.buffer);

  // 1. Write ICONDIR Header (6 bytes)
  dataView.setUint16(0, 0, true); // idReserved = 0
  dataView.setUint16(2, 1, true); // idType = 1 (ICO)
  dataView.setUint16(4, numImages, true); // idCount

  // 2. Write ICONDIRENTRY for each frame (16 bytes each)
  let currentOffset = dirSize;

  for (let i = 0; i < numImages; i++) {
    const frame = frames[i];
    const entryOffset = headerSize + i * dirEntrySize;
    const pngLength = frame.pngBuffer.byteLength;

    // bWidth & bHeight: 0 indicates 256px
    const w = frame.width >= 256 ? 0 : frame.width;
    const h = frame.height >= 256 ? 0 : frame.height;

    dataView.setUint8(entryOffset + 0, w); // bWidth
    dataView.setUint8(entryOffset + 1, h); // bHeight
    dataView.setUint8(entryOffset + 2, 0); // bColorCount = 0 (32-bit color)
    dataView.setUint8(entryOffset + 3, 0); // bReserved = 0
    dataView.setUint16(entryOffset + 4, 1, true); // wPlanes = 1
    dataView.setUint16(entryOffset + 6, 32, true); // wBitCount = 32
    dataView.setUint32(entryOffset + 8, pngLength, true); // dwBytesInRes
    dataView.setUint32(entryOffset + 12, currentOffset, true); // dwImageOffset

    // Copy PNG image data into the calculated offset
    icoBuffer.set(frame.pngBuffer, currentOffset);
    currentOffset += pngLength;
  }

  return icoBuffer;
}

/**
 * Helper to convert an encoded ICO Uint8Array into a downloadable Blob.
 */
export function createIcoBlob(frames: IcoFrame[]): Blob {
  const icoData = encodeIco(frames);
  return new Blob([icoData], { type: "image/x-icon" });
}
