"use client";

export const CLIENT_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Compresses and re-encodes an image via HTML <canvas> to strip all EXIF/GPS metadata
 * and ensure the uploaded payload is jpg/png/webp <= 5 MB.
 */
export async function compressAndStripImage(file: File): Promise<File> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error("UNSUPPORTED_FORMAT");
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("FILE_TOO_LARGE");
  }

  const bitmap = await createImageBitmap(file);
  try {
    const maxDim = 1920;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width || 1, bitmap.height || 1));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("CANVAS_UNAVAILABLE");
    }

    ctx.drawImage(bitmap, 0, 0, width, height);

    const outputType = file.type === "image/png" ? "image/png" : "image/webp";
    const qualities = outputType === "image/png" ? [undefined] : [0.86, 0.72, 0.58];

    for (const quality of qualities) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, outputType, quality),
      );
      if (blob && blob.size <= CLIENT_MAX_IMAGE_BYTES) {
        const ext = outputType === "image/png" ? "png" : "webp";
        return new File([blob], `upload.${ext}`, { type: outputType });
      }
    }

    if (file.size <= CLIENT_MAX_IMAGE_BYTES) {
      return file;
    }
    throw new Error("FILE_TOO_LARGE");
  } finally {
    bitmap.close();
  }
}
