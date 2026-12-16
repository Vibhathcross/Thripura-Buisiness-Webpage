"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PusherClient from "pusher-js";
import { MessageCircle, Minus, X } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type {
  ChatAttachmentDto,
  ChatMessageDto,
  CustomerConversationSummaryDto,
} from "@/lib/chat/serializers";
import { ChatThread } from "./chat-thread";
import type { ChatLabels, PusherClientConfig } from "./chat-types";

export function FloatingChatWidget({ locale, labels }: { locale: AppLocale; labels: ChatLabels }) {
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState<CustomerConversationSummaryDto | null>(null);
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pusherConfig, setPusherConfig] = useState<PusherClientConfig | null>(null);

  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const markRead = useCallback(async () => {
    await fetch("/api/chat/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    })
      .then(() => {
        setUnreadCount(0);
      })
      .catch(() => undefined);
  }, []);

  const syncConversation = useCallback(async () => {
    const res = await fetch("/api/chat/conversation?limit=25");
    if (!res.ok) return;
    const data = (await res.json()) as {
      conversation: CustomerConversationSummaryDto;
      messages: ChatMessageDto[];
      nextCursor: string | null;
      pusher: PusherClientConfig | null;
    };

    setConversation(data.conversation);
    setMessages(data.messages ?? []);
    setNextCursor(data.nextCursor ?? null);
    setPusherConfig(data.pusher);

    if (openRef.current) {
      if ((data.conversation.unreadForUser ?? 0) > 0) {
        void markRead();
      } else {
        setUnreadCount(0);
      }
    } else {
      setUnreadCount(data.conversation.unreadForUser ?? 0);
    }
  }, [markRead]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/chat/conversation?limit=25")
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          conversation: CustomerConversationSummaryDto;
          messages: ChatMessageDto[];
          nextCursor: string | null;
          pusher: PusherClientConfig | null;
        };
        if (cancelled) return;
        setConversation(data.conversation);
        setMessages(data.messages ?? []);
        setNextCursor(data.nextCursor ?? null);
        setPusherConfig(data.pusher);
        if (!openRef.current) {
          setUnreadCount(data.conversation.unreadForUser ?? 0);
        }
      })
      .catch(() => undefined);

    const handleExternalOpen = () => {
      setOpen(true);
      setUnreadCount(0);
      void markRead();
    };
    window.addEventListener("thripura:open-chat", handleExternalOpen);
    return () => {
      cancelled = true;
      window.removeEventListener("thripura:open-chat", handleExternalOpen);
    };
  }, [markRead]);

  // Subscribe to Pusher private channel if configured; otherwise lightweight background sync
  useEffect(() => {
    if (!conversation?.id) return;

    if (!pusherConfig?.key) {
      const interval = setInterval(
        () => {
          void syncConversation();
        },
        open ? 5000 : 12000,
      );
      return () => clearInterval(interval);
    }

    const pusher = new PusherClient(pusherConfig.key, {
      cluster: pusherConfig.cluster,
      channelAuthorization: {
        endpoint: "/api/pusher/auth",
        transport: "ajax",
      },
    });

    const channel = pusher.subscribe(`private-conversation-${conversation.id}`);
    channel.bind("new-message", (payload: { message?: ChatMessageDto }) => {
      const incoming = payload?.message;
      if (!incoming) return;
      setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
      if (incoming.senderRole === "admin") {
        if (openRef.current) {
          void markRead();
        } else {
          setUnreadCount((c) => c + 1);
        }
      }
    });

    channel.bind("typing", (payload: { senderRole?: string; isTyping?: boolean }) => {
      if (payload?.senderRole === "admin") {
        setPeerTyping(Boolean(payload.isTyping));
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        if (payload.isTyping) {
          typingTimeoutRef.current = setTimeout(() => setPeerTyping(false), 3000);
        }
      }
    });

    channel.bind("messages-read", (payload: { readerRole?: string; readAt?: string }) => {
      if (payload?.readerRole === "admin" && payload.readAt) {
        setMessages((prev) =>
          prev.map((m) =>
            m.senderRole === "user" && !m.readAt ? { ...m, readAt: payload.readAt! } : m,
          ),
        );
      }
    });

    channel.bind("status-updated", (payload: { status?: "open" | "resolved" }) => {
      if (payload?.status) {
        setConversation((prev) => (prev ? { ...prev, status: payload.status! } : prev));
      }
    });

    channel.bind("conversation-deleted", () => {
      setMessages([]);
      setNextCursor(null);
      setUnreadCount(0);
      void syncConversation();
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(`private-conversation-${conversation.id}`);
      pusher.disconnect();
    };
  }, [conversation?.id, pusherConfig, open, markRead, syncConversation]);

  const handleLoadOlder = async () => {
    if (!nextCursor) return;
    setLoadingOlder(true);
    try {
      const res = await fetch(
        `/api/chat/conversation?cursor=${encodeURIComponent(nextCursor)}&limit=25`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages: ChatMessageDto[];
        nextCursor: string | null;
      };
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m.id));
        const older = (data.messages ?? []).filter((m) => !ids.has(m.id));
        return [...older, ...prev];
      });
      setNextCursor(data.nextCursor ?? null);
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSend = async (payload: { text: string; attachments: ChatAttachmentDto[] }) => {
    const res = await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { message?: ChatMessageDto; error?: string };
    if (!res.ok || !data.message) {
      throw new Error(data.error ?? "Failed to send message");
    }
    setMessages((prev) =>
      prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!],
    );
  };

  const handleTypingChange = (isTyping: boolean) => {
    void fetch("/api/chat/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isTyping }),
    }).catch(() => undefined);
  };

  const handleToggleOpen = () => {
    setOpen((wasOpen) => {
      const next = !wasOpen;
      if (next) {
        void markRead();
      }
      return next;
    });
  };

  return (
    <div className="fixed bottom-3 right-3 z-50 flex flex-col items-end gap-3 sm:bottom-4 sm:right-4">
      {open ? (
        <section
          aria-label={labels.panelTitle}
          className="thripura-reveal fixed inset-x-3 bottom-3 sm:static flex h-[min(34rem,calc(100dvh-2rem))] w-[calc(100vw-1.5rem)] sm:h-[32rem] sm:w-[26rem] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
        >
          <header className="flex items-center justify-between gap-2 bg-primary px-4 py-3 text-primary-foreground shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-bold">{labels.panelTitle}</h2>
                {conversation ? (
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium">
                    {conversation.status === "resolved" ? labels.statusResolved : labels.statusOpen}
                  </span>
                ) : null}
              </div>
              <p className="truncate text-[11px] opacity-85">{labels.panelSubtitle}</p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label={labels.minimizeLabel}
                onClick={() => setOpen(false)}
                className="inline-flex size-10 sm:size-8 items-center justify-center rounded-md hover:bg-white/15 cursor-pointer"
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={labels.closeLabel}
                onClick={() => setOpen(false)}
                className="inline-flex size-10 sm:size-8 items-center justify-center rounded-md hover:bg-white/15 cursor-pointer"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          <ChatThread
            locale={locale}
            viewerRole="user"
            conversationId={conversation?.id ?? ""}
            messages={messages}
            nextCursor={nextCursor}
            loadingOlder={loadingOlder}
            peerTyping={peerTyping}
            labels={labels}
            onLoadOlder={handleLoadOlder}
            onSend={handleSend}
            onTypingChange={handleTypingChange}
          />
        </section>
      ) : null}

      <button
        type="button"
        onClick={handleToggleOpen}
        aria-expanded={open}
        aria-label={labels.buttonLabel}
        data-testid="floating-chat-toggle"
        className="relative inline-flex items-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground shadow-lg hover:bg-accent-hover transition-transform active:scale-95 cursor-pointer"
      >
        <MessageCircle className="size-5 shrink-0" aria-hidden="true" />
        <span>{labels.buttonLabel}</span>
        {unreadCount > 0 ? (
          <span
            aria-label={`${unreadCount} unread`}
            className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] font-bold text-white"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>
    </div>
  );
}
