import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/routing";
import type { ChatLabels } from "@/components/chat/chat-types";

export async function getChatLabels(locale: AppLocale): Promise<ChatLabels> {
  const [tChat, tAdmin, tCommon] = await Promise.all([
    getTranslations({ locale, namespace: "Chat" }),
    getTranslations({ locale, namespace: "Admin" }),
    getTranslations({ locale, namespace: "Common" }),
  ]);

  return {
    buttonLabel: tChat("buttonLabel"),
    panelTitle: tChat("panelTitle"),
    panelSubtitle: tChat("panelSubtitle"),
    minimizeLabel: tChat("minimizeLabel"),
    closeLabel: tChat("closeLabel"),
    statusOpen: tChat("statusOpen"),
    statusResolved: tChat("statusResolved"),
    emptyTitle: tChat("emptyTitle"),
    emptyDesc: tChat("emptyDesc"),
    placeholder: tChat("placeholder"),
    messageInputLabel: tChat("messageInputLabel"),
    sendButton: tChat("sendButton"),
    attachButton: tChat("attachButton"),
    uploadingAttachment: tChat("uploadingAttachment"),
    attachmentTooLarge: tChat("attachmentTooLarge"),
    attachmentBadType: tChat("attachmentBadType"),
    loadOlder: tChat("loadOlder"),
    typingIndicator: tChat("typingIndicator"),
    adminBadge: tChat("adminBadge"),
    youBadge: tChat("youBadge"),
    readReceipt: tChat("readReceipt"),
    inboxTitle: tChat("inboxTitle"),
    inboxSearchLabel: tChat("inboxSearchLabel"),
    inboxSearchPlaceholder: tChat("inboxSearchPlaceholder"),
    inboxEmpty: tChat("inboxEmpty"),
    inboxSelectPrompt: tChat("inboxSelectPrompt"),
    markResolved: tChat("markResolved"),
    reopenChat: tChat("reopenChat"),
    deleteChat: tChat("deleteChat"),
    deleteChatConfirmTitle: tChat("deleteChatConfirmTitle"),
    deleteChatConfirmDesc: tChat("deleteChatConfirmDesc"),
    chatDeletedToast: tChat("chatDeletedToast"),
    statusUpdatedToast: tChat("statusUpdatedToast"),
    searchButton: tAdmin("searchButton"),
    clearButton: tAdmin("clearButton"),
    cancel: tCommon("cancel"),
    close: tCommon("close"),
  };
}
