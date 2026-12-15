import type { AppLocale } from "@/i18n/routing";
import { getSessionUser } from "@/lib/auth/guards";
import { getChatLabels } from "@/lib/chat/labels";
import { FloatingChatWidget } from "./floating-chat-widget";

export async function ChatWidgetWrapper({ locale }: { locale: AppLocale }) {
  const user = await getSessionUser();
  if (!user || user.role === "admin") {
    return null;
  }

  const labels = await getChatLabels(locale);
  return <FloatingChatWidget locale={locale} labels={labels} />;
}
