import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { ServiceModel } from "@/lib/db/models";
import { serviceCreateSchema } from "@/lib/admin/schemas";
import { handleAdminCrudCreate } from "@/lib/admin/route-helpers";
import { serializeService } from "@/lib/admin/serializers";

export async function GET() {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  await connectDB();
  const docs = await ServiceModel.find({})
    .sort({ order: 1, createdAt: -1 })
    .limit(100)
    .maxTimeMS(5000)
    .lean();

  return NextResponse.json({ items: docs.map(serializeService) });
}

export async function POST(request: Request) {
  return handleAdminCrudCreate(
    request,
    serviceCreateSchema,
    ServiceModel,
    "service",
    "service.create",
    (data) => ({ ...data }),
    (doc) => serializeService(doc) as unknown as Record<string, unknown>,
  );
}
