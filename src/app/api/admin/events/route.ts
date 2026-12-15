import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { EventModel } from "@/lib/db/models";
import { eventCreateSchema } from "@/lib/admin/schemas";
import { handleAdminCrudCreate } from "@/lib/admin/route-helpers";
import { serializeEvent } from "@/lib/admin/serializers";

export async function GET() {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  await connectDB();
  const docs = await EventModel.find({})
    .sort({ eventDate: 1, order: 1, createdAt: -1 })
    .limit(100)
    .maxTimeMS(5000)
    .lean();

  return NextResponse.json({ items: docs.map(serializeEvent) });
}

export async function POST(request: Request) {
  return handleAdminCrudCreate(
    request,
    eventCreateSchema,
    EventModel,
    "event",
    "event.create",
    (data) => ({
      ...data,
      eventDate: data.eventDate ? new Date(data.eventDate) : null,
    }),
    (doc) => serializeEvent(doc) as unknown as Record<string, unknown>,
  );
}
