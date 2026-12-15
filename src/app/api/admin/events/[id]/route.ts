import { EventModel } from "@/lib/db/models";
import { eventUpdateSchema } from "@/lib/admin/schemas";
import { handleAdminCrudDelete, handleAdminCrudUpdate } from "@/lib/admin/route-helpers";
import { serializeEvent } from "@/lib/admin/serializers";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return handleAdminCrudUpdate(
    request,
    id,
    eventUpdateSchema,
    EventModel,
    "event",
    "event.update",
    (data) => {
      const next: Record<string, unknown> = { ...data };
      if ("eventDate" in data) {
        next.eventDate = data.eventDate ? new Date(data.eventDate) : null;
      }
      return next;
    },
    (doc) => serializeEvent(doc) as unknown as Record<string, unknown>,
  );
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return handleAdminCrudDelete(request, id, EventModel, "event", "event.delete");
}
