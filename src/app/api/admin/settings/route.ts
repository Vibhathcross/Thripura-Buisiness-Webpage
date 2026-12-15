import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { SiteSettingsModel } from "@/lib/db/models";
import { parseSafeJsonBody } from "@/lib/security/sanitize";
import { siteSettingsUpdateSchema } from "@/lib/admin/schemas";
import { guardAdminMutation } from "@/lib/admin/route-helpers";
import { logAdminAction, revalidatePublicPortal } from "@/lib/admin/audit";
import { getCloudinaryConfig } from "@/lib/media/cloudinary";
import { BUSINESS_MAPS_DIRECTIONS_URL, BUSINESS_MAPS_EMBED_URL } from "@/lib/utils";

export async function GET() {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  await connectDB();
  const doc = await SiteSettingsModel.findOne({ key: { $eq: "default" } })
    .maxTimeMS(5000)
    .lean();

  const settings = {
    businessName: doc?.businessName ?? { en: "", ml: "" },
    tagline: doc?.tagline ?? { en: "", ml: "" },
    about: doc?.about ?? { en: "", ml: "" },
    address: doc?.address ?? { en: "", ml: "" },
    hours: doc?.hours ?? { en: "", ml: "" },
    marqueeTexts: {
      en: doc?.marqueeTexts?.en ?? [],
      ml: doc?.marqueeTexts?.ml ?? [],
    },
    phone: doc?.phone ?? "",
    email: doc?.email ?? "",
    socialLinks: {
      facebook: doc?.socialLinks?.facebook ?? "",
      instagram: doc?.socialLinks?.instagram ?? "",
      whatsapp: doc?.socialLinks?.whatsapp ?? "",
      youtube: doc?.socialLinks?.youtube ?? "",
    },
    mapLink: doc?.mapLink || BUSINESS_MAPS_DIRECTIONS_URL,
    mapEmbedUrl: doc?.mapEmbedUrl || BUSINESS_MAPS_EMBED_URL,
  };

  return NextResponse.json({
    settings,
    cloudinaryConfigured: getCloudinaryConfig().configured,
  });
}

export async function PUT(request: Request) {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  const parsed = await parseSafeJsonBody(request, siteSettingsUpdateSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const updated = await SiteSettingsModel.findOneAndUpdate(
    { key: "default" },
    {
      $set: {
        key: "default",
        businessName: parsed.data.businessName,
        tagline: parsed.data.tagline,
        about: parsed.data.about,
        address: parsed.data.address,
        hours: parsed.data.hours,
        marqueeTexts: parsed.data.marqueeTexts,
        phone: parsed.data.phone,
        email: parsed.data.email,
        socialLinks: parsed.data.socialLinks,
        mapLink: parsed.data.mapLink || BUSINESS_MAPS_DIRECTIONS_URL,
        mapEmbedUrl: parsed.data.mapEmbedUrl || BUSINESS_MAPS_EMBED_URL,
      },
    },
    { upsert: true, new: true, runValidators: true },
  )
    .maxTimeMS(5000)
    .lean();

  revalidatePublicPortal();
  await logAdminAction({
    user: guard.user,
    action: "settings.update",
    targetType: "site_settings",
    targetId: "default",
    request,
  });

  return NextResponse.json({ settings: updated });
}
