"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  Layers,
  Loader2,
  Paperclip,
  Phone,
  Send,
  Tag,
  X,
} from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { ChatAttachmentDto, ChatMessageDto } from "@/lib/chat/serializers";
import {
  formatStructuredDueDate,
  parseStructuredChatMessage,
  type ParsedStructuredChatMessage,
} from "@/lib/chat/structured-message";
import { sanitizeExternalUrl } from "@/lib/security/urls";
import { compressAndStripImage, CLIENT_MAX_IMAGE_BYTES } from "@/lib/media/client-image";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import type { ChatLabels } from "./chat-types";

const MAX_TEXT = 2000;
const ALLOWED_CHAT_UPLOAD_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
]);

function formatMsgTime(iso: string, locale: AppLocale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function StructuredChatCard({
  parsed,
  isOwn,
  locale,
}: {
  parsed: ParsedStructuredChatMessage;
  isOwn: boolean;
  locale: AppLocale;
}) {
  const isMl = locale === "ml";

  if (parsed.kind === "work_order") {
    const hasMeta = Boolean(parsed.mobile || parsed.copies || parsed.dueDate || parsed.specs);
    return (
      <div className="space-y-3 min-w-0">
        <div
          className={cn(
            "flex items-start gap-2.5 pb-2.5 border-b",
            isOwn ? "border-white/20" : "border-border",
          )}
        >
          <span
            className={cn(
              "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
              isOwn ? "bg-white/20 text-white" : "bg-primary/10 text-primary",
            )}
          >
            <ClipboardList className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <p
              className={cn(
                "text-[10px] font-bold uppercase tracking-wider",
                isOwn ? "text-white/80" : "text-primary",
              )}
            >
              {isMl ? "വർക്ക് ഓർഡർ" : "Booked Work Order"}
            </p>
            <h4 className="text-sm font-bold leading-snug break-words">{parsed.serviceTitle}</h4>
          </div>
        </div>

        {hasMeta ? (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {parsed.mobile ? (
              <div
                className={cn(
                  "rounded-xl px-2.5 py-2 space-y-0.5",
                  isOwn
                    ? "bg-white/15 border border-white/20"
                    : "bg-surface-muted border border-border",
                )}
              >
                <dt
                  className={cn(
                    "flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide",
                    isOwn ? "text-white/75" : "text-foreground-muted",
                  )}
                >
                  <Phone className="size-3 shrink-0" aria-hidden="true" />
                  <span>{isMl ? "മൊബൈൽ" : "Mobile"}</span>
                </dt>
                <dd className="font-semibold tabular-nums break-all">{parsed.mobile}</dd>
              </div>
            ) : null}

            {parsed.copies ? (
              <div
                className={cn(
                  "rounded-xl px-2.5 py-2 space-y-0.5",
                  isOwn
                    ? "bg-white/15 border border-white/20"
                    : "bg-surface-muted border border-border",
                )}
              >
                <dt
                  className={cn(
                    "flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide",
                    isOwn ? "text-white/75" : "text-foreground-muted",
                  )}
                >
                  <Layers className="size-3 shrink-0" aria-hidden="true" />
                  <span>{isMl ? "കോപ്പികൾ" : "Copies"}</span>
                </dt>
                <dd className="font-semibold tabular-nums">{parsed.copies}</dd>
              </div>
            ) : null}

            {parsed.dueDate ? (
              <div
                className={cn(
                  "rounded-xl px-2.5 py-2 space-y-0.5",
                  isOwn
                    ? "bg-white/15 border border-white/20"
                    : "bg-surface-muted border border-border",
                )}
              >
                <dt
                  className={cn(
                    "flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide",
                    isOwn ? "text-white/75" : "text-foreground-muted",
                  )}
                >
                  <Calendar className="size-3 shrink-0" aria-hidden="true" />
                  <span>{isMl ? "ലഭിക്കേണ്ട തീയതി" : "Due Date"}</span>
                </dt>
                <dd className="font-semibold">{formatStructuredDueDate(parsed.dueDate, locale)}</dd>
              </div>
            ) : null}

            {parsed.specs ? (
              <div
                className={cn(
                  "sm:col-span-2 rounded-xl px-2.5 py-2 space-y-0.5",
                  isOwn
                    ? "bg-white/15 border border-white/20"
                    : "bg-surface-muted border border-border",
                )}
              >
                <dt
                  className={cn(
                    "flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide",
                    isOwn ? "text-white/75" : "text-foreground-muted",
                  )}
                >
                  <Tag className="size-3 shrink-0" aria-hidden="true" />
                  <span>{isMl ? "പേപ്പർ / ഫിനിഷ്" : "Specs"}</span>
                </dt>
                <dd className="font-medium break-words leading-snug">{parsed.specs}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {parsed.note ? (
          <div
            className={cn(
              "rounded-xl px-3 py-2.5 space-y-1",
              isOwn
                ? "bg-black/15 border border-white/15"
                : "bg-surface-subtle border border-border",
            )}
          >
            <p
              className={cn(
                "text-[10px] font-bold uppercase tracking-wider",
                isOwn ? "text-white/75" : "text-foreground-muted",
              )}
            >
              {isMl ? "ജോലിയുടെ വിവരണം" : "Work Instructions"}
            </p>
            <p className="text-[13px] whitespace-pre-wrap break-words leading-relaxed">
              {parsed.note}
            </p>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2.5 min-w-0">
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 pb-2 border-b",
          isOwn ? "border-white/20" : "border-border",
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-md",
              isOwn
                ? "bg-white/20 text-white"
                : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
            )}
          >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p
              className={cn(
                "text-[10px] font-bold uppercase tracking-wider",
                isOwn ? "text-white/75" : "text-foreground-muted",
              )}
            >
              {isMl ? "ഓർഡർ അപ്‌ഡേറ്റ്" : "Order Update"}
            </p>
            <p className="text-xs sm:text-sm font-bold leading-snug break-words">
              {parsed.serviceTitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
              isOwn
                ? "bg-white/20 text-white"
                : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
            )}
          >
            {parsed.status}
          </span>
          {parsed.paymentStatus ? (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                isOwn ? "bg-white/15 text-white" : "bg-sky-500/15 text-sky-700 dark:text-sky-300",
              )}
            >
              <CreditCard className="size-2.5" aria-hidden="true" />
              <span>{parsed.paymentStatus}</span>
            </span>
          ) : null}
        </div>
      </div>

      {parsed.note ? (
        <p className="text-[13px] whitespace-pre-wrap break-words leading-relaxed">{parsed.note}</p>
      ) : null}
    </div>
  );
}

export interface ChatThreadProps {
  locale: AppLocale;
  viewerRole: "user" | "admin";
  conversationId: string;
  messages: ChatMessageDto[];
  nextCursor: string | null;
  loadingOlder: boolean;
  peerTyping: boolean;
  labels: Pick<
    ChatLabels,
    | "emptyTitle"
    | "emptyDesc"
    | "placeholder"
    | "messageInputLabel"
    | "sendButton"
    | "attachButton"
    | "uploadingAttachment"
    | "attachmentTooLarge"
    | "attachmentBadType"
    | "loadOlder"
    | "typingIndicator"
    | "adminBadge"
    | "youBadge"
    | "readReceipt"
  >;
  onLoadOlder: () => Promise<void>;
  onSend: (payload: { text: string; attachments: ChatAttachmentDto[] }) => Promise<void>;
  onTypingChange?: (isTyping: boolean) => void;
}

export function ChatThread({
  locale,
  viewerRole,
  conversationId,
  messages,
  nextCursor,
  loadingOlder,
  peerTyping,
  labels,
  onLoadOlder,
  onSend,
  onTypingChange,
}: ChatThreadProps) {
  const inputId = useId();
  const fileInputId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const prevLengthRef = useRef(0);
  const { showToast } = useToast();

  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachmentDto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const lastConversationRef = useRef(conversationId);

  useEffect(() => {
    if (lastConversationRef.current !== conversationId) {
      lastConversationRef.current = conversationId;
      prevLengthRef.current = 0;
    }
    const list = listRef.current;
    if (!list) return;
    if (messages.length > prevLengthRef.current || peerTyping) {
      list.scrollTop = list.scrollHeight;
    }
    prevLengthRef.current = messages.length;
  }, [conversationId, messages.length, peerTyping]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  const notifyTyping = (nextText: string) => {
    if (!onTypingChange) return;
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    onTypingChange(nextText.trim().length > 0);
    typingTimerRef.current = setTimeout(() => {
      onTypingChange(false);
    }, 2200);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_CHAT_UPLOAD_MIMES.has(file.type)) {
      showToast(labels.attachmentBadType, "error");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    if (attachments.length >= 3) {
      showToast("Maximum 3 attachments per message.", "error");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    setUploading(true);
    try {
      let uploadFile: File = file;
      if (file.type !== "application/pdf") {
        uploadFile = await compressAndStripImage(file);
      } else if (file.size > CLIENT_MAX_IMAGE_BYTES) {
        throw new Error("FILE_TOO_LARGE");
      }

      const fd = new FormData();
      fd.append("file", uploadFile, file.name || uploadFile.name);

      const res = await fetch("/api/chat/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { attachment?: ChatAttachmentDto; error?: string };
      if (!res.ok || !data.attachment) {
        throw new Error(data.error ?? "Upload failed");
      }
      setAttachments((prev) => [...prev, data.attachment!]);
    } catch (err) {
      const msg =
        err instanceof Error && err.message === "FILE_TOO_LARGE"
          ? labels.attachmentTooLarge
          : err instanceof Error
            ? err.message
            : "Upload failed";
      showToast(msg, "error");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || sending || uploading) return;

    setSending(true);
    try {
      await onSend({ text: trimmed, attachments });
      setText("");
      setAttachments([]);
      onTypingChange?.(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to send message", "error");
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      formRef.current?.requestSubmit();
    }
  };

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 bg-surface-muted/40"
      >
        {nextCursor ? (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={loadingOlder}
              onClick={() => void onLoadOlder()}
              className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-primary hover:bg-surface-muted disabled:opacity-50 cursor-pointer"
            >
              {loadingOlder ? "..." : labels.loadOlder}
            </button>
          </div>
        ) : null}

        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-surface p-5 text-center space-y-1.5 my-4">
            <p className="text-sm font-semibold text-foreground">{labels.emptyTitle}</p>
            <p className="text-xs text-foreground-secondary leading-relaxed">{labels.emptyDesc}</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderRole === viewerRole;
            const structured = msg.text ? parseStructuredChatMessage(msg.text) : null;
            return (
              <div
                key={msg.id}
                className={cn("flex flex-col gap-1", isOwn ? "items-end" : "items-start")}
              >
                <div
                  className={cn(
                    "min-w-0 rounded-2xl text-sm shadow-xs space-y-2.5 overflow-hidden",
                    structured
                      ? "w-full max-w-[94%] sm:max-w-[90%] px-4 py-3"
                      : "max-w-[85%] px-3.5 py-2.5",
                    isOwn
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-surface border border-border text-foreground rounded-bl-sm",
                  )}
                >
                  {structured ? (
                    <StructuredChatCard parsed={structured} isOwn={isOwn} locale={locale} />
                  ) : msg.text ? (
                    <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                  ) : null}

                  {msg.attachments.length > 0 ? (
                    <div className="space-y-1.5">
                      {msg.attachments.map((att, idx) => {
                        const safeUrl = sanitizeExternalUrl(att.url);
                        if (!safeUrl) return null;
                        const isPdf = att.mimeType === "application/pdf";
                        const isAudio = att.mimeType.startsWith("audio/");
                        if (isAudio) {
                          return (
                            <div
                              key={`${msg.id}-att-${idx}`}
                              className={cn(
                                "rounded-lg border p-2 space-y-1",
                                isOwn
                                  ? "border-white/25 bg-white/10 text-white"
                                  : "border-border bg-surface-muted text-foreground",
                              )}
                            >
                              <audio
                                controls
                                preload="metadata"
                                src={safeUrl}
                                className="w-56 max-w-full h-8"
                              />
                              <p className="truncate text-[11px] opacity-85">{att.originalName}</p>
                            </div>
                          );
                        }
                        return isPdf ? (
                          <a
                            key={`${msg.id}-att-${idx}`}
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={cn(
                              "flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs underline-offset-2 hover:underline",
                              isOwn
                                ? "border-white/25 bg-white/10 text-white"
                                : "border-border bg-surface-muted text-foreground",
                            )}
                          >
                            <FileText className="size-4 shrink-0" aria-hidden="true" />
                            <span className="truncate max-w-44">{att.originalName}</span>
                          </a>
                        ) : (
                          <a
                            key={`${msg.id}-att-${idx}`}
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block overflow-hidden rounded-lg border border-black/15"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={safeUrl}
                              alt={att.originalName}
                              loading="lazy"
                              className="max-h-44 w-full object-cover"
                            />
                          </a>
                        );
                      })}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center gap-2 px-1 text-[11px] text-foreground-muted">
                  <span>{isOwn ? labels.youBadge : labels.adminBadge}</span>
                  <span>•</span>
                  <time dateTime={msg.createdAt}>{formatMsgTime(msg.createdAt, locale)}</time>
                  {isOwn && msg.readAt ? <span>• {labels.readReceipt}</span> : null}
                </div>
              </div>
            );
          })
        )}

        {peerTyping ? (
          <p className="text-xs italic text-foreground-muted px-1" aria-live="polite">
            {labels.typingIndicator}
          </p>
        ) : null}
      </div>

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="border-t border-border bg-surface p-2.5 space-y-2 shrink-0"
      >
        {attachments.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {attachments.map((att, idx) => (
              <span
                key={`${att.cloudinaryPublicId}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2.5 py-1 text-xs text-foreground"
              >
                <span className="truncate max-w-32">{att.originalName}</span>
                <button
                  type="button"
                  aria-label="Remove attachment"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                  }
                  className="text-foreground-muted hover:text-danger cursor-pointer"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <div className="flex items-end gap-2">
          <label
            htmlFor={fileInputId}
            title={labels.attachButton}
            className={cn(
              "inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-foreground-secondary hover:bg-surface-muted cursor-pointer",
              (uploading || sending) && "opacity-50 pointer-events-none",
            )}
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Paperclip className="size-4" aria-hidden="true" />
            )}
            <span className="sr-only">{labels.attachButton}</span>
          </label>
          <input
            ref={fileRef}
            id={fileInputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf,audio/webm,audio/ogg,audio/mp4,audio/mpeg,audio/wav"
            disabled={uploading || sending}
            onChange={handleFilePick}
            className="sr-only"
          />

          <div className="flex-1 min-w-0">
            <label htmlFor={inputId} className="sr-only">
              {labels.messageInputLabel}
            </label>
            <textarea
              id={inputId}
              rows={2}
              maxLength={MAX_TEXT}
              value={text}
              onKeyDown={handleKeyDown}
              onChange={(e) => {
                setText(e.target.value);
                notifyTyping(e.target.value);
              }}
              placeholder={labels.placeholder}
              className="w-full resize-none rounded-lg border border-border-strong bg-surface px-3 py-2 text-base sm:text-sm text-foreground placeholder:text-foreground-muted"
            />
          </div>

          <button
            type="submit"
            disabled={sending || uploading || (!text.trim() && attachments.length === 0)}
            aria-label={labels.sendButton}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
          >
            {sending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex justify-end text-[11px] text-foreground-muted">
          {text.length} / {MAX_TEXT}
        </div>
      </form>
    </div>
  );
}
