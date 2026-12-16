"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  Layers,
  Mic,
  Phone,
  Search,
  Square,
  Trash2,
  User,
  Users,
} from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import type { WorkOrderPaymentStatus, WorkOrderStatus } from "@/lib/db/models";
import type { ChatAttachmentDto } from "@/lib/chat/serializers";
import {
  WORK_ORDER_PAYMENT_STATUSES,
  WORK_ORDER_STATUSES,
  type WorkOrderDto,
} from "@/lib/work-orders/schemas";
import { CLIENT_MAX_IMAGE_BYTES } from "@/lib/media/client-image";
import { sanitizeExternalUrl } from "@/lib/security/urls";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { DeleteConfirmModal } from "@/components/admin/delete-confirm-modal";
import { cn } from "@/lib/utils";
import type { AdminLabels } from "./admin-types";

const WORK_STATUS_BADGE: Record<WorkOrderStatus, string> = {
  submitted: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
  confirmed: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  reviewing: "bg-amber-500/15 text-amber-800 dark:text-amber-200",
  in_progress: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  ready: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  completed: "bg-emerald-600/20 text-emerald-800 dark:text-emerald-200",
  cancelled: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

const PAYMENT_STATUS_BADGE: Record<WorkOrderPaymentStatus, string> = {
  unpaid: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  partial: "bg-amber-500/15 text-amber-800 dark:text-amber-200",
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};

interface OrderDraft {
  status: WorkOrderStatus;
  paymentStatus: WorkOrderPaymentStatus;
  quotedAmount: string;
  paymentNote: string;
  note: string;
  existingAttachments: ChatAttachmentDto[];
  pendingAudioBlob: Blob | null;
  pendingAudioPreview: string;
}

function pickRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/ogg",
    "audio/mp4",
  ];
  for (const m of candidates) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return undefined;
}

function extFromAudioMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("mp4")) return "m4a";
  if (lower.includes("wav")) return "wav";
  if (lower.includes("mpeg") || lower.includes("mp3")) return "mp3";
  return "webm";
}

export function WorkOrdersManager({ locale, labels }: { locale: AppLocale; labels: AdminLabels }) {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<WorkOrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grouped" | "flat">("grouped");
  const [queryInput, setQueryInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [paymentFilter, setPaymentFilter] = useState<string>("");
  const [drafts, setDrafts] = useState<Record<string, OrderDraft>>({});
  const [savingId, setSavingId] = useState<string>("");
  const [recordingOrderId, setRecordingOrderId] = useState<string>("");
  const [deleteTarget, setDeleteTarget] = useState<WorkOrderDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      if (streamRef.current) {
        for (const t of streamRef.current.getTracks()) t.stop();
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (activeQuery) params.set("q", activeQuery);
    if (statusFilter) params.set("status", statusFilter);
    if (paymentFilter) params.set("paymentStatus", paymentFilter);

    fetch(`/api/admin/work-orders?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { items?: WorkOrderDto[] };
        if (cancelled) return;
        const items = data.items ?? [];
        setOrders(items);
        const map: Record<string, OrderDraft> = {};
        for (const o of items) {
          map[o.id] = {
            status: o.status,
            paymentStatus: o.paymentStatus ?? "unpaid",
            quotedAmount: typeof o.quotedAmount === "number" ? String(o.quotedAmount) : "",
            paymentNote: o.paymentNote ?? "",
            note: o.adminNote ?? "",
            existingAttachments: o.adminAttachments ?? [],
            pendingAudioBlob: null,
            pendingAudioPreview: "",
          };
        }
        setDrafts(map);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeQuery, statusFilter, paymentFilter]);

  const stopStreamTracks = () => {
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) t.stop();
      streamRef.current = null;
    }
  };

  const handleStartVoiceReply = async (orderId: string) => {
    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      showToast("Voice recording is not supported in this browser.", "error");
      return;
    }

    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const preferredMime = pickRecorderMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) chunksRef.current.push(evt.data);
      };

      recorder.onstop = () => {
        stopStreamTracks();
        const rawMime = (recorder.mimeType || preferredMime || "audio/webm").split(";")[0]!.trim();
        const blob = new Blob(chunksRef.current, { type: rawMime || "audio/webm" });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setDrafts((prev) => {
            const existing = prev[orderId];
            if (!existing) return prev;
            if (existing.pendingAudioPreview) URL.revokeObjectURL(existing.pendingAudioPreview);
            return {
              ...prev,
              [orderId]: {
                ...existing,
                pendingAudioBlob: blob,
                pendingAudioPreview: url,
              },
            };
          });
        }
        setRecordingOrderId("");
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setRecordingOrderId(orderId);
    } catch {
      stopStreamTracks();
      setRecordingOrderId("");
      showToast("Microphone access denied or unavailable.", "error");
    }
  };

  const handleStopVoiceReply = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const handleRemoveVoiceDraft = (orderId: string) => {
    setDrafts((prev) => {
      const existing = prev[orderId];
      if (!existing) return prev;
      if (existing.pendingAudioPreview) URL.revokeObjectURL(existing.pendingAudioPreview);
      return {
        ...prev,
        [orderId]: {
          ...existing,
          pendingAudioBlob: null,
          pendingAudioPreview: "",
          existingAttachments: [],
        },
      };
    });
  };

  const handleUpdateOrder = async (orderId: string, overrideStatus?: WorkOrderStatus) => {
    const current = drafts[orderId];
    if (!current && !overrideStatus) return;

    const nextStatus = overrideStatus ?? current!.status;
    const nextPayment = current?.paymentStatus ?? "unpaid";
    const nextNote = current?.note ?? "";
    const rawQuote = current?.quotedAmount?.trim() ?? "";
    let parsedQuote: number | null = null;
    if (rawQuote) {
      const n = Number(rawQuote);
      if (!Number.isFinite(n) || n < 0 || n > 10_000_000) {
        showToast("Quoted price must be between 0 and 10,000,000.", "error");
        return;
      }
      parsedQuote = Math.round(n * 100) / 100;
    }
    const nextPaymentNote = (current?.paymentNote ?? "").trim();

    setSavingId(orderId);
    try {
      let finalAttachments: ChatAttachmentDto[] = [...(current?.existingAttachments ?? [])];

      if (current?.pendingAudioBlob) {
        if (current.pendingAudioBlob.size > CLIENT_MAX_IMAGE_BYTES) {
          throw new Error("Voice reply exceeds 5 MB limit.");
        }
        const ext = extFromAudioMime(current.pendingAudioBlob.type);
        const fd = new FormData();
        fd.append("file", current.pendingAudioBlob, `admin-reply-${orderId}.${ext}`);
        const uploadRes = await fetch("/api/chat/upload", { method: "POST", body: fd });
        const uploadData = (await uploadRes.json()) as {
          attachment?: ChatAttachmentDto;
          error?: string;
        };
        if (!uploadRes.ok || !uploadData.attachment) {
          throw new Error(uploadData.error ?? "Voice upload failed");
        }
        finalAttachments = [uploadData.attachment];
      }

      const res = await fetch(`/api/admin/work-orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          paymentStatus: nextPayment,
          quotedAmount: parsedQuote,
          paymentNote: nextPaymentNote,
          adminNote: nextNote,
          adminAttachments: finalAttachments,
        }),
      });
      const data = (await res.json()) as { item?: WorkOrderDto; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error ?? "Failed to update work order");
      }

      if (current?.pendingAudioPreview) {
        URL.revokeObjectURL(current.pendingAudioPreview);
      }

      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.item! : o)));
      setDrafts((prev) => ({
        ...prev,
        [orderId]: {
          status: data.item!.status,
          paymentStatus: data.item!.paymentStatus,
          quotedAmount:
            typeof data.item!.quotedAmount === "number" ? String(data.item!.quotedAmount) : "",
          paymentNote: data.item!.paymentNote ?? "",
          note: data.item!.adminNote,
          existingAttachments: data.item!.adminAttachments ?? [],
          pendingAudioBlob: null,
          pendingAudioPreview: "",
        },
      }));
      showToast(labels.orderStatusUpdated, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update status", "error");
    } finally {
      setSavingId("");
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/work-orders/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Delete failed");
      }
      setOrders((prev) => prev.filter((o) => o.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast(labels.deletedToast, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    } finally {
      setDeleting(false);
    }
  };

  // Group orders per customer while keeping each customer sorted by latest activity
  const customerGroups = Array.from(
    orders
      .reduce((acc, order) => {
        const key = order.userId;
        const group = acc.get(key) ?? {
          userId: key,
          customerName: order.customerName || "Customer",
          customerEmail: order.customerEmail || "",
          mobileNumber: order.mobileNumber || "",
          items: [] as WorkOrderDto[],
        };
        group.items.push(order);
        acc.set(key, group);
        return acc;
      }, new Map<string, { userId: string; customerName: string; customerEmail: string; mobileNumber: string; items: WorkOrderDto[] }>())
      .values(),
  );

  const renderOrderCard = (order: WorkOrderDto) => {
    const draft = drafts[order.id] ?? {
      status: order.status,
      paymentStatus: order.paymentStatus,
      quotedAmount: typeof order.quotedAmount === "number" ? String(order.quotedAmount) : "",
      paymentNote: order.paymentNote ?? "",
      note: order.adminNote,
      existingAttachments: order.adminAttachments ?? [],
      pendingAudioBlob: null,
      pendingAudioPreview: "",
    };
    const serviceTitle = order.serviceTitle[locale] || order.serviceTitle.en;
    const isRecordingThis = recordingOrderId === order.id;

    return (
      <Card key={order.id} className="relative p-5 sm:p-6 space-y-4">
        {order.serviceId ? (
          <span className="absolute top-3 right-3 sm:top-4 sm:right-5 inline-flex items-center gap-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
            <BookmarkCheck className="size-3 shrink-0" aria-hidden="true" />
            <span>{labels.orderFromServiceBadge}</span>
          </span>
        ) : null}
        <div
          className={cn(
            "flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3",
            order.serviceId && "pt-6 sm:pt-5",
          )}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-foreground">{serviceTitle}</h3>
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                  WORK_STATUS_BADGE[order.status],
                )}
              >
                {labels.orderStatusMap[order.status]}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                  PAYMENT_STATUS_BADGE[order.paymentStatus],
                )}
              >
                <CreditCard className="size-3" aria-hidden="true" />
                <span>{labels.paymentStatusMap[order.paymentStatus]}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground-secondary">
              <span className="font-semibold text-foreground">
                {order.customerName || "Customer"}
              </span>
              {order.customerEmail ? <span>{order.customerEmail}</span> : null}
              {order.mobileNumber ? (
                <a
                  href={`tel:${order.mobileNumber.replace(/[^\d+]/g, "")}`}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  <Phone className="size-3.5" aria-hidden="true" />
                  <span>{order.mobileNumber}</span>
                </a>
              ) : null}
              <span>{new Date(order.createdAt).toLocaleDateString()}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {order.status === "submitted" ? (
              <Button
                type="button"
                variant="accent"
                size="sm"
                disabled={savingId === order.id}
                onClick={() => void handleUpdateOrder(order.id, "confirmed")}
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>{labels.orderQuickConfirm}</span>
              </Button>
            ) : null}
            <Button type="button" variant="danger" size="sm" onClick={() => setDeleteTarget(order)}>
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>{labels.deleteItem}</span>
            </Button>
          </div>
        </div>

        <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
          {order.workNote}
        </p>

        {(order.copies || order.dueDate || order.paperOrFinish) && (
          <div className="flex flex-wrap gap-2 text-xs">
            {order.copies ? (
              <span className="inline-flex items-center gap-1 rounded bg-surface-muted px-2.5 py-1">
                <Layers className="size-3.5 text-primary" aria-hidden="true" />
                <span>Copies: {order.copies}</span>
              </span>
            ) : null}
            {order.dueDate ? (
              <span className="inline-flex items-center gap-1 rounded bg-surface-muted px-2.5 py-1">
                <Calendar className="size-3.5 text-accent" aria-hidden="true" />
                <span>Due: {new Date(order.dueDate).toLocaleDateString()}</span>
              </span>
            ) : null}
            {order.paperOrFinish ? (
              <span className="inline-flex items-center gap-1 rounded bg-surface-muted px-2.5 py-1">
                Specs: {order.paperOrFinish}
              </span>
            ) : null}
          </div>
        )}

        {order.attachments.length > 0 ? (
          <div className="flex flex-wrap gap-3">
            {order.attachments.map((att, idx) => {
              const safeUrl = sanitizeExternalUrl(att.url);
              if (!safeUrl) return null;
              if (att.mimeType.startsWith("audio/")) {
                return (
                  <div
                    key={`${order.id}-att-${idx}`}
                    className="rounded-lg border border-border bg-surface-subtle p-2 max-w-full"
                  >
                    <audio
                      controls
                      preload="metadata"
                      src={safeUrl}
                      className="w-60 max-w-full h-8"
                    />
                  </div>
                );
              }
              return (
                <a
                  key={`${order.id}-att-${idx}`}
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-subtle px-2.5 py-1.5 text-xs text-primary hover:underline"
                >
                  <FileText className="size-3.5" aria-hidden="true" />
                  <span className="truncate max-w-44">{att.originalName}</span>
                </a>
              );
            })}
          </div>
        ) : null}

        <div className="space-y-3 border-t border-border pt-3">
          <div className="grid gap-3 sm:grid-cols-12 items-end">
            <div className="sm:col-span-3 space-y-1">
              <label
                htmlFor={`status-${order.id}`}
                className="block text-xs font-medium text-foreground-secondary"
              >
                {labels.orderStatusLabel}
              </label>
              <select
                id={`status-${order.id}`}
                value={draft.status}
                onChange={(e) =>
                  setDrafts((prev) => ({
                    ...prev,
                    [order.id]: {
                      ...draft,
                      status: e.target.value as WorkOrderStatus,
                    },
                  }))
                }
                className="h-10 w-full rounded-md border border-border-strong bg-surface px-2.5 text-base sm:text-sm text-foreground"
              >
                {WORK_ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {labels.orderStatusMap[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label
                htmlFor={`payment-${order.id}`}
                className="block text-xs font-medium text-foreground-secondary"
              >
                {labels.paymentStatusLabel}
              </label>
              <select
                id={`payment-${order.id}`}
                value={draft.paymentStatus}
                onChange={(e) =>
                  setDrafts((prev) => ({
                    ...prev,
                    [order.id]: {
                      ...draft,
                      paymentStatus: e.target.value as WorkOrderPaymentStatus,
                    },
                  }))
                }
                className="h-10 w-full rounded-md border border-border-strong bg-surface px-2.5 text-base sm:text-sm text-foreground"
              >
                {WORK_ORDER_PAYMENT_STATUSES.map((p) => (
                  <option key={p} value={p}>
                    {labels.paymentStatusMap[p]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-6 space-y-1">
              <label
                htmlFor={`note-${order.id}`}
                className="block text-xs font-medium text-foreground-secondary"
              >
                {labels.orderAdminNoteLabel}
              </label>
              <input
                id={`note-${order.id}`}
                type="text"
                value={draft.note}
                maxLength={1000}
                onChange={(e) =>
                  setDrafts((prev) => ({
                    ...prev,
                    [order.id]: { ...draft, note: e.target.value },
                  }))
                }
                placeholder={labels.orderAdminNotePlaceholder}
                className="h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-base sm:text-sm text-foreground"
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <label
                htmlFor={`quote-${order.id}`}
                className="block text-xs font-medium text-foreground-secondary"
              >
                {labels.orderQuotedAmountLabel}
              </label>
              <input
                id={`quote-${order.id}`}
                type="number"
                inputMode="decimal"
                min={0}
                max={10000000}
                step="0.01"
                value={draft.quotedAmount}
                onChange={(e) =>
                  setDrafts((prev) => ({
                    ...prev,
                    [order.id]: { ...draft, quotedAmount: e.target.value },
                  }))
                }
                placeholder="₹ 2500"
                className="h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-base sm:text-sm text-foreground"
              />
            </div>

            <div className="sm:col-span-8 space-y-1">
              <label
                htmlFor={`paynote-${order.id}`}
                className="block text-xs font-medium text-foreground-secondary"
              >
                {labels.orderPaymentNoteLabel}
              </label>
              <input
                id={`paynote-${order.id}`}
                type="text"
                value={draft.paymentNote}
                maxLength={300}
                onChange={(e) =>
                  setDrafts((prev) => ({
                    ...prev,
                    [order.id]: { ...draft, paymentNote: e.target.value },
                  }))
                }
                placeholder={labels.orderPaymentNotePlaceholder}
                className="h-10 w-full rounded-md border border-border-strong bg-surface px-3 text-base sm:text-sm text-foreground"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {!isRecordingThis ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={savingId === order.id}
                  onClick={() => void handleStartVoiceReply(order.id)}
                >
                  <Mic className="size-3.5 text-danger" aria-hidden="true" />
                  <span>{labels.orderRecordVoiceReply}</span>
                </Button>
              ) : (
                <Button type="button" variant="danger" size="sm" onClick={handleStopVoiceReply}>
                  <Square className="size-3.5 fill-current" aria-hidden="true" />
                  <span>{labels.orderStopVoiceReply}</span>
                </Button>
              )}

              {draft.pendingAudioPreview ? (
                <div className="flex flex-wrap items-center gap-2">
                  <audio controls src={draft.pendingAudioPreview} className="w-52 max-w-full h-8" />
                  <button
                    type="button"
                    onClick={() => handleRemoveVoiceDraft(order.id)}
                    className="text-xs text-danger hover:underline cursor-pointer"
                  >
                    {labels.orderRemoveVoiceReply}
                  </button>
                </div>
              ) : draft.existingAttachments.length > 0 && draft.existingAttachments[0]?.url ? (
                <div className="flex flex-wrap items-center gap-2">
                  <audio
                    controls
                    preload="metadata"
                    src={sanitizeExternalUrl(draft.existingAttachments[0].url) ?? undefined}
                    className="w-52 max-w-full h-8"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveVoiceDraft(order.id)}
                    className="text-xs text-danger hover:underline cursor-pointer"
                  >
                    {labels.orderRemoveVoiceReply}
                  </button>
                </div>
              ) : null}
            </div>

            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={savingId === order.id || isRecordingThis}
              onClick={() => void handleUpdateOrder(order.id)}
            >
              {labels.orderUpdateButton}
            </Button>
          </div>
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setLoading(true);
            setActiveQuery(queryInput.trim());
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[200px] sm:min-w-64">
            <label
              htmlFor="admin-orders-search"
              className="mb-1 block text-xs font-medium text-foreground-secondary"
            >
              {labels.ordersTitle}
            </label>
            <input
              id="admin-orders-search"
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={labels.ordersSearchPlaceholder}
              className="w-full min-h-10 rounded-md border border-border-strong bg-surface px-3 py-2 text-base sm:text-sm text-foreground"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setLoading(true);
              setStatusFilter(e.target.value);
            }}
            aria-label={labels.orderStatusLabel}
            className="h-10 rounded-md border border-border-strong bg-surface px-3 text-base sm:text-sm text-foreground"
          >
            <option value="">{labels.ordersAllStatuses}</option>
            {WORK_ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {labels.orderStatusMap[st]}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => {
              setLoading(true);
              setPaymentFilter(e.target.value);
            }}
            aria-label={labels.paymentStatusLabel}
            className="h-10 rounded-md border border-border-strong bg-surface px-3 text-base sm:text-sm text-foreground"
          >
            <option value="">{labels.ordersAllPayments}</option>
            {WORK_ORDER_PAYMENT_STATUSES.map((p) => (
              <option key={p} value={p}>
                {labels.paymentStatusMap[p]}
              </option>
            ))}
          </select>

          <Button type="submit" variant="primary" size="md">
            <Search className="size-4" aria-hidden="true" />
            <span>{labels.searchButton}</span>
          </Button>
          {activeQuery || statusFilter || paymentFilter ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setQueryInput("");
                setActiveQuery("");
                setStatusFilter("");
                setPaymentFilter("");
              }}
            >
              {labels.clearButton}
            </Button>
          ) : null}
        </form>
      </search>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={viewMode === "grouped" ? "primary" : "outline"}
          size="sm"
          onClick={() => setViewMode("grouped")}
        >
          <Users className="size-3.5" aria-hidden="true" />
          <span>{labels.ordersViewGrouped}</span>
        </Button>
        <Button
          type="button"
          variant={viewMode === "flat" ? "primary" : "outline"}
          size="sm"
          onClick={() => setViewMode("flat")}
        >
          <ClipboardList className="size-3.5" aria-hidden="true" />
          <span>{labels.ordersViewFlat}</span>
        </Button>
      </div>

      {loading ? (
        <Card className="p-8 text-center text-sm text-foreground-muted">...</Card>
      ) : orders.length === 0 ? (
        <Card className="p-8 text-center space-y-2 text-foreground-muted">
          <ClipboardList className="size-8 mx-auto opacity-60" aria-hidden="true" />
          <p className="text-sm">{labels.ordersEmpty}</p>
        </Card>
      ) : viewMode === "grouped" ? (
        <div className="space-y-6">
          {customerGroups.map((group) => (
            <div
              key={group.userId}
              className="rounded-2xl border border-border bg-surface-subtle/50 p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-sm">
                    <User className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-foreground">
                      {group.customerName}
                    </h3>
                    <div className="flex flex-wrap gap-x-3 text-xs text-foreground-secondary">
                      {group.customerEmail ? <span>{group.customerEmail}</span> : null}
                      {group.mobileNumber ? <span>{group.mobileNumber}</span> : null}
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {labels.customerWorksCount.replace("{count}", String(group.items.length))}
                </span>
              </div>

              <div className="space-y-4">{group.items.map((o) => renderOrderCard(o))}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">{orders.map((o) => renderOrderCard(o))}</div>
      )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title={labels.deleteConfirmTitle}
        description={labels.orderDeleteConfirm}
        confirmLabel={labels.deleteItem}
        cancelLabel={labels.cancel}
        closeLabel={labels.close}
        deleting={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDeleteConfirm()}
      />
    </div>
  );
}
