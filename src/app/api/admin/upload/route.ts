import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkAdminUploadRateLimit } from "@/lib/security/rate-limit";
import { connectDB } from "@/lib/db/mongoose";
import { logAdminAction } from "@/lib/admin/audit";
import {
  MAX_IMAGE_BYTES,
  detectImageMime,
  getCloudinaryConfig,
  uploadImageToCloudinary,
} from "@/lib/media/cloudinary";

const ALLOWED_FOLDERS = new Set(["banners", "services", "offers", "events"]);

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  const limit = await checkAdminUploadRateLimit(authResult.user.id);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Upload rate limit exceeded" }, { status: 429 });
  }

  const cfg = getCloudinaryConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          "Cloudinary credentials are missing in .env.local (NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).",
        code: "CLOUDINARY_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  const declaredLen = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLen) && declaredLen > MAX_IMAGE_BYTES + 256 * 1024) {
    return NextResponse.json({ error: "Image must be under 5 MB" }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart payload" }, { status: 400 });
  }

  const file = formData.get("file");
  const folderRaw = formData.get("folder");
  const folder =
    typeof folderRaw === "string" && ALLOWED_FOLDERS.has(folderRaw) ? folderRaw : "general";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Image file is required" }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Image must be under 5 MB" }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectImageMime(bytes);
  if (!detectedMime) {
    return NextResponse.json(
      { error: "Only valid JPG, PNG, or WebP images are accepted" },
      { status: 400 },
    );
  }

  try {
    const uploaded = await uploadImageToCloudinary(Buffer.from(bytes), detectedMime, folder);
    await connectDB();
    await logAdminAction({
      user: authResult.user,
      action: "media.upload",
      targetType: "media",
      targetId: uploaded.publicId,
      details: { folder, mime: detectedMime, bytes: uploaded.bytes },
      request,
    });

    return NextResponse.json(
      {
        imageUrl: uploaded.secureUrl,
        cloudinaryPublicId: uploaded.publicId,
        bytes: uploaded.bytes,
        format: uploaded.format,
      },
      { status: 201 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
