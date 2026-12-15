"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PusherClient from "pusher-js";
import { CheckCircle2, ChevronLeft, MessageSquare, RotateCcw, Search, Trash2 } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type {
  AdminConversationItemDto,
  ChatAttachmentDto,
  ChatMessageDto,
} from "@/lib/chat/serializers";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { DeleteConfirmModal } from "@/components/admin/delete-confirm-modal";
import { ChatThread } from "@/components/chat/chat-thread";
import type { ChatLabels, PusherClientConfig } from "@/components/chat/chat-types";
import { cn } from "@/lib/utils";

export function AdminInboxManager({
  locale,
  labels,
  onUnreadChange,
}: {
  locale: AppLocale;
  labels: ChatLabels;
  onUnreadChange?: (count: number) => void;
}) {
  const { showToast } = useToast();
  const [queryInput, setQueryInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [conversations, setConversations] = useState<AdminConversationItemDto[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessageDto[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [pusherConfig, setPusherConfig] = useState<PusherClientConfig | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminConversationItemDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const selectedIdRef = useRef(selectedId);
  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const loadInbox = useCallback(
    async (q: string) => {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      const res = await fetch(`/api/admin/inbox?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        items: AdminConversationItemDto[];
        totalUnread: number;
        pusher: PusherClientConfig | null;
      };
      setConversations(data.items ?? []);
      setPusherConfig(data.pusher);
      onUnreadChange?.(data.totalUnread ?? 0);
    },
    [onUnreadChange],
  );

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) return;
    const res = await fetch(`/api/admin/inbox/${conversationId}/messages?limit=30`);
    if (!res.ok) return;
    const data = (await res.json()) as {
      items: ChatMessageDto[];
      nextCursor: string | null;
    };
    setMessages(data.items ?? []);
    setNextCursor(data.nextCursor ?? null);
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unreadForAdmin: 0 } : c)),
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (activeQuery) params.set("q", activeQuery);
    fetch(`/api/admin/inbox?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          items: AdminConversationItemDto[];
          totalUnread: number;
          pusher: PusherClientConfig | null;
        };
        if (cancelled) return;
        setConversations(data.items ?? []);
        setPusherConfig(data.pusher);
        onUnreadChange?.(data.totalUnread ?? 0);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeQuery, onUnreadChange]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    fetch(`/api/admin/inbox/${selectedId}/messages?limit=30`)
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          items: ChatMessageDto[];
          nextCursor: string | null;
        };
        if (cancelled) return;
        setMessages(data.items ?? []);
        setNextCursor(data.nextCursor ?? null);
        setConversations((prev) =>
          prev.map((c) => (c.id === selectedId ? { ...c, unreadForAdmin: 0 } : c)),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  // Real-time Pusher or graceful fallback polling
  useEffect(() => {
    if (!pusherConfig?.key) {
      const interval = setInterval(() => {
        void loadInbox(activeQuery);
        if (selectedIdRef.current) {
          void loadMessages(selectedIdRef.current);
        }
      }, 5000);
      return () => clearInterval(interval);
    }

    const pusher = new PusherClient(pusherConfig.key, {
      cluster: pusherConfig.cluster,
      channelAuthorization: {
        endpoint: "/api/pusher/auth",
        transport: "ajax",
      },
    });

    const inboxChannel = pusher.subscribe("private-admin-inbox");
    inboxChannel.bind("new-message", () => {
      void loadInbox(activeQuery);
    });
    inboxChannel.bind("status-updated", () => {
      void loadInbox(activeQuery);
    });
    inboxChannel.bind("conversation-deleted", (payload: { conversationId?: string }) => {
      if (payload?.conversationId === selectedIdRef.current) {
        setSelectedId("");
      }
      void loadInbox(activeQuery);
    });

    let convChannel: ReturnType<PusherClient["subscribe"]> | null = null;
    if (selectedId) {
      convChannel = pusher.subscribe(`private-conversation-${selectedId}`);
      convChannel.bind("new-message", (payload: { message?: ChatMessageDto }) => {
        const msg = payload?.message;
        if (!msg) return;
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        if (msg.senderRole === "user") {
          void fetch("/api/chat/read", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ conversationId: selectedId }),
          }).catch(() => undefined);
        }
      });

      convChannel.bind("typing", (payload: { senderRole?: string; isTyping?: boolean }) => {
        if (payload?.senderRole === "user") {
          setPeerTyping(Boolean(payload.isTyping));
          if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
          if (payload.isTyping) {
            typingTimerRef.current = setTimeout(() => setPeerTyping(false), 3000);
          }
        }
      });
    }

    return () => {
      inboxChannel.unbind_all();
      pusher.unsubscribe("private-admin-inbox");
      if (convChannel && selectedId) {
        convChannel.unbind_all();
        pusher.unsubscribe(`private-conversation-${selectedId}`);
      }
      pusher.disconnect();
    };
  }, [activeQuery, selectedId, pusherConfig, loadInbox, loadMessages]);

  const selectedConversation = conversations.find((c) => c.id === selectedId) ?? null;

  const handleLoadOlder = async () => {
    if (!selectedId || !nextCursor) return;
    setLoadingOlder(true);
    try {
      const res = await fetch(
        `/api/admin/inbox/${selectedId}/messages?cursor=${encodeURIComponent(nextCursor)}&limit=30`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        items: ChatMessageDto[];
        nextCursor: string | null;
      };
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m.id));
        const older = (data.items ?? []).filter((m) => !ids.has(m.id));
        return [...older, ...prev];
      });
      setNextCursor(data.nextCursor ?? null);
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSendReply = async (payload: { text: string; attachments: ChatAttachmentDto[] }) => {
    if (!selectedId) return;
    const res = await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: selectedId, ...payload }),
    });
    const data = (await res.json()) as { message?: ChatMessageDto; error?: string };
    if (!res.ok || !data.message) {
      throw new Error(data.error ?? "Failed to send reply");
    }
    setMessages((prev) =>
      prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!],
    );
    void loadInbox(activeQuery);
  };

  const handleTypingChange = (isTyping: boolean) => {
    if (!selectedId) return;
    void fetch("/api/chat/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: selectedId, isTyping }),
    }).catch(() => undefined);
  };

  const handleToggleStatus = async () => {
    if (!selectedConversation) return;
    const nextStatus = selectedConversation.status === "resolved" ? "open" : "resolved";
    const res = await fetch(`/api/admin/inbox/${selectedConversation.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) {
      showToast("Failed to update status", "error");
      return;
    }
    setConversations((prev) =>
      prev.map((c) => (c.id === selectedConversation.id ? { ...c, status: nextStatus } : c)),
    );
    showToast(labels.statusUpdatedToast, "success");
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/inbox/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Failed to delete conversation");
      }
      setConversations((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (selectedId === deleteTarget.id) {
        setSelectedId("");
        setPeerTyping(false);
        setMessages([]);
        setNextCursor(null);
      }
      setDeleteTarget(null);
      showToast(labels.chatDeletedToast, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete chat", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setActiveQuery(queryInput.trim());
          }}
          className="flex flex-wrap items-end gap-2"
        >
          <div className="flex-1 min-w-0">
            <label
              htmlFor="admin-inbox-search"
              className="mb-1 block text-xs font-medium text-foreground-secondary"
            >
              {labels.inboxSearchLabel}
            </label>
            <input
              id="admin-inbox-search"
              type="search"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={labels.inboxSearchPlaceholder}
              className="w-full min-h-10 rounded-md border border-border-strong bg-surface px-3 py-2 text-base sm:text-sm text-foreground"
            />
          </div>
          <Button type="submit" variant="primary" size="md">
            <Search className="size-4" aria-hidden="true" />
            <span>{labels.searchButton}</span>
          </Button>
          {activeQuery ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setQueryInput("");
                setActiveQuery("");
              }}
            >
              {labels.clearButton}
            </Button>
          ) : null}
        </form>
      </search>

      <div className="grid gap-4 lg:grid-cols-12 min-h-[28rem] lg:min-h-[34rem]">
        <Card
          className={cn(
            "lg:col-span-4 p-0 overflow-hidden flex-col",
            selectedConversation ? "hidden lg:flex" : "flex",
          )}
        >
          <div className="border-b border-border bg-surface-subtle px-4 py-3 text-sm font-semibold text-foreground">
            {labels.inboxTitle} ({conversations.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-border max-h-[calc(100dvh-16rem)] lg:max-h-[34rem]">
            {conversations.length === 0 ? (
              <p className="p-6 text-center text-sm text-foreground-muted">{labels.inboxEmpty}</p>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setPeerTyping(false);
                      setSelectedId(conv.id);
                    }}
                    className={cn(
                      "w-full text-left px-4 py-3 space-y-1 transition-colors cursor-pointer",
                      isSelected ? "bg-primary/10" : "hover:bg-surface-subtle/70",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-sm text-foreground">
                        {conv.customerName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-foreground-secondary">
                          {conv.customerLanguage}
                        </span>
                        {conv.unreadForAdmin > 0 ? (
                          <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-danger px-1.5 text-[10px] font-bold text-white">
                            {conv.unreadForAdmin}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <p className="truncate text-xs text-foreground-muted">{conv.customerEmail}</p>
                    <div className="flex items-center justify-between gap-2 text-xs text-foreground-secondary">
                      <span className="truncate">{conv.lastMessagePreview || "—"}</span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium",
                          conv.status === "resolved"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-500/15 text-amber-800 dark:text-amber-200",
                        )}
                      >
                        {conv.status === "resolved" ? labels.statusResolved : labels.statusOpen}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        <Card
          className={cn(
            "lg:col-span-8 p-0 overflow-hidden flex-col h-[min(75dvh,36rem)] lg:h-[34rem]",
            selectedConversation ? "flex" : "hidden lg:flex",
          )}
        >
          {!selectedConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2 text-foreground-muted">
              <MessageSquare className="size-8 opacity-60" aria-hidden="true" />
              <p className="text-sm max-w-sm">{labels.inboxSelectPrompt}</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle px-3 sm:px-4 py-3 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPeerTyping(false);
                      setSelectedId("");
                    }}
                    aria-label="Back"
                    className="lg:hidden px-2 shrink-0"
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </Button>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-foreground">
                      {selectedConversation.customerName}
                    </h2>
                    <p className="truncate text-xs text-foreground-secondary">
                      {selectedConversation.customerEmail}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={handleToggleStatus}>
                    {selectedConversation.status === "resolved" ? (
                      <>
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        <span>{labels.reopenChat}</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
                        <span>{labels.markResolved}</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => setDeleteTarget(selectedConversation)}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    <span>{labels.deleteChat}</span>
                  </Button>
                </div>
              </div>

              <ChatThread
                key={selectedConversation.id}
                locale={locale}
                viewerRole="admin"
                conversationId={selectedConversation.id}
                messages={messages}
                nextCursor={nextCursor}
                loadingOlder={loadingOlder}
                peerTyping={peerTyping}
                labels={{
                  ...labels,
                  adminBadge: selectedConversation.customerName,
                  youBadge: labels.adminBadge,
                }}
                onLoadOlder={handleLoadOlder}
                onSend={handleSendReply}
                onTypingChange={handleTypingChange}
              />
            </>
          )}
        </Card>
      </div>

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        deleting={deleting}
        title={labels.deleteChatConfirmTitle}
        description={labels.deleteChatConfirmDesc}
        cancelLabel={labels.cancel}
        confirmLabel={labels.deleteChat}
        closeLabel={labels.close}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteConfirm()}
      />
    </div>
  );
}
