import crypto from "node:crypto";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";
export type AllowedAudioMime =
  "audio/webm" | "audio/ogg" | "audio/mp4" | "audio/mpeg" | "audio/wav";
export type AllowedChatMime = AllowedImageMime | "application/pdf" | AllowedAudioMime;

/**
 * Inspects file magic bytes to verify actual image format regardless of filename or Content-Type.
 */
export function detectImageMime(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" + 4 bytes + "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

/**
 * Inspects file magic bytes for chat attachments (JPG, PNG, WebP, PDF, or browser audio).
 */
export function detectChatAttachmentMime(bytes: Uint8Array): AllowedChatMime | null {
  const imageMime = detectImageMime(bytes);
  if (imageMime) return imageMime;

  // PDF: %PDF-
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "application/pdf";
  }

  // WebM / Matroska EBML header: 1A 45 DF A3
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return "audio/webm";
  }

  // OGG / Opus: "OggS"
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x4f &&
    bytes[1] === 0x67 &&
    bytes[2] === 0x67 &&
    bytes[3] === 0x53
  ) {
    return "audio/ogg";
  }

  // WAV: "RIFF" + "WAVE" at bytes 8..11
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  ) {
    return "audio/wav";
  }

  // MP4 / M4A: "ftyp" box at bytes 4..7
  if (
    bytes.length >= 8 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return "audio/mp4";
  }

  // MP3: "ID3" tag or MPEG frame sync (FF FB / FF F3 / FF F2)
  if (
    bytes.length >= 3 &&
    ((bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
      (bytes[0] === 0xff && (bytes[1] === 0xfb || bytes[1] === 0xf3 || bytes[1] === 0xf2)))
  ) {
    return "audio/mpeg";
  }

  return null;
}

export function getCloudinaryConfig(): {
  configured: boolean;
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() ?? "";
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() ?? "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() ?? "";
  return {
    configured: Boolean(cloudName && apiKey && apiSecret),
    cloudName,
    apiKey,
    apiSecret,
  };
}

/**
 * Computes Cloudinary SHA-1 signature for signed Upload/Destroy requests.
 */
export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string,
): string {
  const canonical = Object.keys(params)
    .sort()
    .filter((key) => params[key] !== undefined && params[key] !== "")
    .map((key) => `${key}=${params[key]}`)
    .join("&");

  return crypto.createHash("sha1").update(`${canonical}${apiSecret}`).digest("hex");
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  publicId: string;
  bytes: number;
  format: string;
}

async function uploadToCloudinary(
  buffer: Buffer,
  mime: AllowedChatMime,
  folder: string,
  resourceType: "image" | "raw" | "video",
): Promise<CloudinaryUploadResult> {
  const cfg = getCloudinaryConfig();
  if (!cfg.configured) {
    throw new Error("CLOUDINARY_NOT_CONFIGURED");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const safeFolder = `thripura-offsets/${folder.replace(/[^a-z0-9_-]/gi, "")}`;
  const signParams = {
    folder: safeFolder,
    timestamp,
  };
  const signature = signCloudinaryParams(signParams, cfg.apiSecret);

  const extMap: Record<AllowedChatMime, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
  };
  const ext = extMap[mime] ?? "bin";
  const formData = new FormData();
  const blob = new Blob([new Uint8Array(buffer)], { type: mime });
  formData.append("file", blob, `upload.${ext}`);
  formData.append("api_key", cfg.apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", safeFolder);
  formData.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/upload`;
  const response = await fetch(endpoint, {
    method: "POST",
    body: formData,
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Cloudinary upload failed (${response.status}): ${text.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    secure_url?: string;
    public_id?: string;
    bytes?: number;
    format?: string;
  };

  if (!data.secure_url || !data.public_id) {
    throw new Error("Cloudinary response missing secure_url or public_id");
  }

  return {
    secureUrl: data.secure_url,
    publicId: data.public_id,
    bytes: data.bytes ?? buffer.byteLength,
    format: data.format ?? ext,
  };
}

/**
 * Signs and uploads a magic-byte-verified image buffer to Cloudinary.
 */
export async function uploadImageToCloudinary(
  buffer: Buffer,
  mime: AllowedImageMime,
  folder: string,
): Promise<CloudinaryUploadResult> {
  return uploadToCloudinary(buffer, mime, folder, "image");
}

/**
 * Signs and uploads a magic-byte-verified chat attachment (image, PDF, or audio note) to Cloudinary.
 */
export async function uploadChatAttachmentToCloudinary(
  buffer: Buffer,
  mime: AllowedChatMime,
): Promise<CloudinaryUploadResult> {
  const resourceType =
    mime === "application/pdf" ? "raw" : mime.startsWith("audio/") ? "video" : "image";
  return uploadToCloudinary(buffer, mime, "chat", resourceType);
}

/**
 * Deletes a Cloudinary asset by public_id using a signed Admin destroy request.
 */
export async function destroyCloudinaryAsset(
  publicId: string | undefined | null,
  mimeType?: string,
): Promise<void> {
  const trimmed = publicId?.trim();
  if (!trimmed || trimmed.startsWith("local-")) return;

  const cfg = getCloudinaryConfig();
  if (!cfg.configured) return;

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams({ public_id: trimmed, timestamp }, cfg.apiSecret);

  const body = new URLSearchParams({
    public_id: trimmed,
    api_key: cfg.apiKey,
    timestamp: String(timestamp),
    signature,
  });

  const resourceType =
    mimeType === "application/pdf" ? "raw" : mimeType?.startsWith("audio/") ? "video" : "image";
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/destroy`;
  await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
}
