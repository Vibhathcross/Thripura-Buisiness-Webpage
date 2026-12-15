import { NextResponse } from "next/server";
import { BannerModel } from "@/lib/db/models";
import { bannerReorderSchema } from "@/lib/admin/schemas";
import { guardAdminMutation } from "@/lib/admin/route-helpers";
import { parseSafeJsonBody } from "@/lib/security/sanitize";
import { logAdminAction, revalidatePublicPortal } from "@/lib/admin/audit";

export async function PUT(request: Request) {
  const guard = await guardAdminMutation(request);
  if (!guard.ok) return guard.response;

  const parsed = await parseSafeJsonBody(request, bannerReorderSchema);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const ops = parsed.data.orderedIds.map((id, index) => ({
    updateOne: {
      filter: { _id: id },
      update: { $set: { order: index } },
    },
  }));

  await BannerModel.bulkWrite(ops);
  revalidatePublicPortal();
  await logAdminAction({
    user: guard.user,
    action: "banner.reorder",
    targetType: "banner",
    targetId: "reorder",
    details: { count: parsed.data.orderedIds.length },
    request,
  });

  return NextResponse.json({ ok: true });
}
