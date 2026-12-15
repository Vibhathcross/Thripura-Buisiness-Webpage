import { revalidateTag } from "next/cache";
import type { AuthenticatedUser } from "@/lib/auth/guards";
import { AuditLogModel } from "@/lib/db/models";
import { PUBLIC_CONTENT_CACHE_TAG } from "@/lib/content/public-data";
import { getClientIp } from "@/lib/security/sanitize";

export interface AuditEntryInput {
  user: AuthenticatedUser;
  action: string;
  targetType:
    | "banner"
    | "service"
    | "offer"
    | "event"
    | "site_settings"
    | "media"
    | "chat"
    | "email"
    | "work_order";
  targetId?: string;
  details?: Record<string, unknown>;
  request: Request;
}

export async function logAdminAction({
  user,
  action,
  targetType,
  targetId = "",
  details = {},
  request,
}: AuditEntryInput): Promise<void> {
  try {
    await AuditLogModel.create({
      actorId: user.id,
      actorEmail: user.email,
      action,
      targetType,
      targetId,
      details,
      ip: getClientIp(request),
    });
  } catch {
    // Do not block primary admin mutation if audit write encounters a transient hiccup
  }
}

export function revalidatePublicPortal(): void {
  revalidateTag(PUBLIC_CONTENT_CACHE_TAG, "max");
}
