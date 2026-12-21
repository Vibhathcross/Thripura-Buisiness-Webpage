import { NextResponse } from "next/server";
import type { Model } from "mongoose";
import type { z } from "zod";
import { requireApiAdmin, type AuthenticatedUser } from "@/lib/auth/guards";
import { verifySameOrigin } from "@/lib/security/origin";
import { checkAdminWriteRateLimit } from "@/lib/security/rate-limit";
import { parseSafeJsonBody } from "@/lib/security/sanitize";
import { connectDB } from "@/lib/db/mongoose";
import { isValidObjectId } from "@/lib/admin/schemas";
import { logAdminAction, revalidatePublicPortal, type AuditEntryInput } from "@/lib/admin/audit";
import { destroyCloudinaryAsset } from "@/lib/media/cloudinary";

export async function guardAdminMutation(
  request: Request,
): Promise<{ ok: true; user: AuthenticatedUser } | { ok: false; response: NextResponse }> {
  if (!verifySameOrigin(request)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid request origin" }, { status: 403 }),
    };
  }
  const authResult = await requireApiAdmin();
  if (!authResult.ok) {
    return authResult;
  }
  const limit = await checkAdminWriteRateLimit(authResult.user.id);
  if (!limit.allowed) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Too many admin requests" }, { status: 429 }),
    };
  }
  await connectDB();
  return { ok: true, user: authResult.user };
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface MediaDocShape {
  _id: { toString(): string };
  cloudinaryPublicId?: string;
}

export async function handleAdminCrudCreate<
  TSchema extends z.ZodTypeAny,
  TDoc extends MediaDocShape,
>(
  request: Request,
  schema: TSchema,
  model: Model<TDoc>,
  targetType: AuditEntryInput["targetType"],
  action: string,
  mapData: (parsed: z.infer<TSchema>) => Record<string, unknown> | Promise<Record<string, unknown>>,
  serialize: (doc: TDoc) => Record<string, unknown>,
): Promise<NextResponse> {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  const parsed = await parseSafeJsonBody(request, schema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const docData = await mapData(parsed.data);
  const created = (await model.create(docData as never)) as TDoc;
  revalidatePublicPortal();
  await logAdminAction({
    user: guard.user,
    action,
    targetType,
    targetId: created._id.toString(),
    request,
  });

  return NextResponse.json({ item: serialize(created) }, { status: 201 });
}

export async function handleAdminCrudUpdate<
  TSchema extends z.ZodTypeAny,
  TDoc extends MediaDocShape,
>(
  request: Request,
  id: string,
  schema: TSchema,
  model: Model<TDoc>,
  targetType: AuditEntryInput["targetType"],
  action: string,
  mapUpdate: (parsed: z.infer<TSchema>) => Record<string, unknown>,
  serialize: (doc: TDoc) => Record<string, unknown>,
): Promise<NextResponse> {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "Invalid resource ID" }, { status: 400 });
  }

  const parsed = await parseSafeJsonBody(request, schema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const existing = await model.findById(id).maxTimeMS(5000);
  if (!existing) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  const oldPublicId = existing.cloudinaryPublicId;
  const updates = mapUpdate(parsed.data);
  Object.assign(existing, updates);
  await (existing as unknown as { save(): Promise<unknown> }).save();

  const newPublicId =
    typeof updates.cloudinaryPublicId === "string" ? updates.cloudinaryPublicId : oldPublicId;
  if (oldPublicId && newPublicId && oldPublicId !== newPublicId) {
    await destroyCloudinaryAsset(oldPublicId);
  }

  revalidatePublicPortal();
  await logAdminAction({
    user: guard.user,
    action,
    targetType,
    targetId: id,
    request,
  });

  return NextResponse.json({ item: serialize(existing) });
}

export async function handleAdminCrudDelete<TDoc extends MediaDocShape>(
  request: Request,
  id: string,
  model: Model<TDoc>,
  targetType: AuditEntryInput["targetType"],
  action: string,
): Promise<NextResponse> {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "Invalid resource ID" }, { status: 400 });
  }

  const deleted = await model.findByIdAndDelete(id).maxTimeMS(5000).lean<TDoc | null>();
  if (!deleted) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  await destroyCloudinaryAsset(deleted.cloudinaryPublicId);
  revalidatePublicPortal();
  await logAdminAction({
    user: guard.user,
    action,
    targetType,
    targetId: id,
    request,
  });

  return NextResponse.json({ ok: true });
}
