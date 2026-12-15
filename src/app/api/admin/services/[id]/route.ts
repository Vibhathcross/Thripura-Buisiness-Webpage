import { ServiceModel } from "@/lib/db/models";
import { serviceUpdateSchema } from "@/lib/admin/schemas";
import { handleAdminCrudDelete, handleAdminCrudUpdate } from "@/lib/admin/route-helpers";
import { serializeService } from "@/lib/admin/serializers";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return handleAdminCrudUpdate(
    request,
    id,
    serviceUpdateSchema,
    ServiceModel,
    "service",
    "service.update",
    (data) => ({ ...data }),
    (doc) => serializeService(doc) as unknown as Record<string, unknown>,
  );
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return handleAdminCrudDelete(request, id, ServiceModel, "service", "service.delete");
}
