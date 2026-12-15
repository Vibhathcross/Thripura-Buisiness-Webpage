import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { AuditLogModel } from "@/lib/db/models";

export async function GET(request: Request) {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  const url = new URL(request.url);
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1),
  );
  const limit = Math.max(
    1,
    Math.min(50, Number.parseInt(url.searchParams.get("limit") ?? "20", 10) || 20),
  );

  await connectDB();

  const [items, total] = await Promise.all([
    AuditLogModel.find({})
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .maxTimeMS(5000)
      .lean(),
    AuditLogModel.countDocuments({}).maxTimeMS(5000),
  ]);

  return NextResponse.json({
    items: items.map((log) => ({
      id: log._id.toString(),
      actorEmail: log.actorEmail,
      action: log.action,
      targetType: log.targetType,
      targetId: log.targetId,
      ip: log.ip,
      createdAt: log.createdAt ? new Date(log.createdAt).toISOString() : null,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}
