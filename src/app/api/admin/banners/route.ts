import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { BannerModel } from "@/lib/db/models";
import { bannerCreateSchema } from "@/lib/admin/schemas";
import { handleAdminCrudCreate } from "@/lib/admin/route-helpers";
import { serializeBanner } from "@/lib/admin/serializers";

export async function GET() {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  await connectDB();
  const docs = await BannerModel.find({})
    .sort({ order: 1, createdAt: -1 })
    .limit(50)
    .maxTimeMS(5000)
    .lean();

  return NextResponse.json({ items: docs.map(serializeBanner) });
}

export async function POST(request: Request) {
  return handleAdminCrudCreate(
    request,
    bannerCreateSchema,
    BannerModel,
    "banner",
    "banner.create",
    async (data) => {
      const lastBanner = await BannerModel.findOne({})
        .sort({ order: -1 })
        .select("order")
        .maxTimeMS(5000)
        .lean();
      const nextOrder = (lastBanner?.order ?? -1) + 1;
      return { ...data, order: nextOrder };
    },
    (doc) => serializeBanner(doc) as unknown as Record<string, unknown>,
  );
}
