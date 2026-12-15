import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { OfferModel } from "@/lib/db/models";
import { offerCreateSchema } from "@/lib/admin/schemas";
import { handleAdminCrudCreate } from "@/lib/admin/route-helpers";
import { serializeOffer } from "@/lib/admin/serializers";

export async function GET() {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  await connectDB();
  const docs = await OfferModel.find({})
    .sort({ order: 1, createdAt: -1 })
    .limit(100)
    .maxTimeMS(5000)
    .lean();

  return NextResponse.json({ items: docs.map(serializeOffer) });
}

export async function POST(request: Request) {
  return handleAdminCrudCreate(
    request,
    offerCreateSchema,
    OfferModel,
    "offer",
    "offer.create",
    (data) => ({
      ...data,
      startDate: data.startDate ? new Date(data.startDate) : null,
      endDate: data.endDate ? new Date(data.endDate) : null,
    }),
    (doc) => serializeOffer(doc) as unknown as Record<string, unknown>,
  );
}
