import type { ChatMessageDto } from "@/lib/chat/serializers";

export interface ChatLabels {
  buttonLabel: string;
  panelTitle: string;
  panelSubtitle: string;
  minimizeLabel: string;
  closeLabel: string;
  statusOpen: string;
  statusResolved: string;
  emptyTitle: string;
  emptyDesc: string;
  placeholder: string;
  messageInputLabel: string;
  sendButton: string;
  attachButton: string;
  uploadingAttachment: string;
  attachmentTooLarge: string;
  attachmentBadType: string;
  loadOlder: string;
  typingIndicator: string;
  adminBadge: string;
  youBadge: string;
  readReceipt: string;
  inboxTitle: string;
  inboxSearchLabel: string;
  inboxSearchPlaceholder: string;
  inboxEmpty: string;
  inboxSelectPrompt: string;
  markResolved: string;
  reopenChat: string;
  deleteChat: string;
  deleteChatConfirmTitle: string;
  deleteChatConfirmDesc: string;
  chatDeletedToast: string;
  statusUpdatedToast: string;
  searchButton: string;
  clearButton: string;
  cancel: string;
  close: string;
}

export interface PusherClientConfig {
  key: string;
  cluster: string;
}

export interface PusherNewMessagePayload {
  message: ChatMessageDto;
}
