import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { connectDB } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/db/models";
import { escapeRegex } from "@/lib/admin/route-helpers";

export async function GET(request: Request) {
  const authResult = await requireApiAdmin();
  if (!authResult.ok) return authResult.response;

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1),
  );
  const limit = Math.max(
    1,
    Math.min(50, Number.parseInt(url.searchParams.get("limit") ?? "15", 10) || 15),
  );

  await connectDB();

  const filter: Record<string, unknown> = {};
  if (q) {
    const safeRegex = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: safeRegex }, { email: safeRegex }];
  }

  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .select("_id name email role preferredLanguage emailVerified createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .maxTimeMS(5000)
      .lean(),
    UserModel.countDocuments(filter).maxTimeMS(5000),
  ]);

  return NextResponse.json({
    items: items.map((u) => ({
      id: u._id.toString(),
      name: u.name,
      email: u.email,
      role: u.role,
      preferredLanguage: u.preferredLanguage,
      emailVerified: u.emailVerified ? new Date(u.emailVerified).toISOString() : null,
      createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : null,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}
