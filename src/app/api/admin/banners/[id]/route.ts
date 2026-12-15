import { BannerModel } from "@/lib/db/models";
import { bannerUpdateSchema } from "@/lib/admin/schemas";
import { handleAdminCrudDelete, handleAdminCrudUpdate } from "@/lib/admin/route-helpers";
import { serializeBanner } from "@/lib/admin/serializers";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return handleAdminCrudUpdate(
    request,
    id,
    bannerUpdateSchema,
    BannerModel,
    "banner",
    "banner.update",
    (data) => ({ ...data }),
    (doc) => serializeBanner(doc) as unknown as Record<string, unknown>,
  );
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return handleAdminCrudDelete(request, id, BannerModel, "banner", "banner.delete");
}
