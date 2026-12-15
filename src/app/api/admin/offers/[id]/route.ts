import { OfferModel } from "@/lib/db/models";
import { offerUpdateSchema } from "@/lib/admin/schemas";
import { handleAdminCrudDelete, handleAdminCrudUpdate } from "@/lib/admin/route-helpers";
import { serializeOffer } from "@/lib/admin/serializers";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return handleAdminCrudUpdate(
    request,
    id,
    offerUpdateSchema,
    OfferModel,
    "offer",
    "offer.update",
    (data) => {
      const next: Record<string, unknown> = { ...data };
      if ("startDate" in data) {
        next.startDate = data.startDate ? new Date(data.startDate) : null;
      }
      if ("endDate" in data) {
        next.endDate = data.endDate ? new Date(data.endDate) : null;
      }
      return next;
    },
    (doc) => serializeOffer(doc) as unknown as Record<string, unknown>,
  );
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return handleAdminCrudDelete(request, id, OfferModel, "offer", "offer.delete");
}
