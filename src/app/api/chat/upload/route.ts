import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/guards";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkChatDailyUploadCap, checkChatUploadRateLimit } from "@/lib/security/rate-limit";
import {
  MAX_IMAGE_BYTES,
  detectChatAttachmentMime,
  getCloudinaryConfig,
  uploadChatAttachmentToCloudinary,
} from "@/lib/media/cloudinary";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const [shortLimit, dailyLimit] = await Promise.all([
    checkChatUploadRateLimit(authResult.user.id),
    checkChatDailyUploadCap(authResult.user.id),
  ]);
  if (!shortLimit.allowed || !dailyLimit.allowed) {
    return NextResponse.json({ error: "Upload rate limit exceeded" }, { status: 429 });
  }

  if (!getCloudinaryConfig().configured) {
    return NextResponse.json(
      { error: "File uploads are currently unavailable. Please configure Cloudinary keys." },
      { status: 503 },
    );
  }

  const declaredLen = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLen) && declaredLen > MAX_IMAGE_BYTES + 256 * 1024) {
    return NextResponse.json({ error: "Attachment must be under 5 MB" }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart payload" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Attachment must be under 5 MB" }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectChatAttachmentMime(bytes);
  if (!detectedMime) {
    return NextResponse.json(
      { error: "Only JPG, PNG, WebP images, PDFs, or audio notes are supported" },
      { status: 400 },
    );
  }

  const cleanName = (file.name || "attachment").replace(/[^\p{L}\p{N}._-]/gu, "_").slice(0, 120);

  try {
    const uploaded = await uploadChatAttachmentToCloudinary(Buffer.from(bytes), detectedMime);
    return NextResponse.json(
      {
        attachment: {
          url: uploaded.secureUrl,
          cloudinaryPublicId: uploaded.publicId,
          mimeType: detectedMime,
          originalName: cleanName,
          sizeBytes: uploaded.bytes,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
