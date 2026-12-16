"use client";

import { useState } from "react";
import { Calendar, FileText, Layers, Phone, RefreshCw, Sparkles, UserCheck } from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import type { WorkOrderPaymentStatus, WorkOrderStatus } from "@/lib/db/models";
import type { WorkOrderDto } from "@/lib/work-orders/schemas";
import { sanitizeExternalUrl } from "@/lib/security/urls";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

export interface ProfileWorkHistoryLabels {
  profileTitle: string;
  profileLanguage: string;
  profileMemberSince: string;
  historyTitle: string;
  historyRefresh: string;
  historyEmptyTitle: string;
  historyEmptyDesc: string;
  bookServiceCta: string;
  colService: string;
  colWorkNote: string;
  colCopies: string;
  colDueDate: string;
  colSpecs: string;
  colStatus: string;
  colSubmitted: string;
  adminNoteLabel: string;
  paymentStatusLabel: string;
  quotedAmountLabel: string;
  paymentNoteLabel: string;
  statusMap: Record<WorkOrderStatus, string>;
  paymentMap: Record<WorkOrderPaymentStatus, string>;
}

const PAYMENT_BADGE_CLASSES: Record<WorkOrderPaymentStatus, string> = {
  unpaid: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  partial: "bg-amber-500/15 text-amber-800 dark:text-amber-200",
  paid: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};

const STATUS_BADGE_CLASSES: Record<WorkOrderStatus, string> = {
  submitted: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
  confirmed: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  reviewing: "bg-amber-500/15 text-amber-800 dark:text-amber-200",
  in_progress: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
  ready: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  completed: "bg-emerald-600/20 text-emerald-800 dark:text-emerald-200",
  cancelled: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

function formatDate(iso: string | null, locale: AppLocale): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function ProfileWorkHistory({
  locale,
  userName,
  preferredLanguage,
  memberSinceIso,
  initialOrders,
  labels,
}: {
  locale: AppLocale;
  userName: string;
  preferredLanguage: string;
  memberSinceIso: string | null;
  initialOrders: WorkOrderDto[];
  labels: ProfileWorkHistoryLabels;
}) {
  const [orders, setOrders] = useState<WorkOrderDto[]>(initialOrders);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/work-orders");
      if (!res.ok) return;
      const data = (await res.json()) as { items?: WorkOrderDto[] };
      if (data.items) setOrders(data.items);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section
      aria-label={labels.profileTitle}
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8"
    >
      <Card className="p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-lg font-bold">
            {userName.trim().charAt(0).toUpperCase() || "U"}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-bold text-foreground">{userName}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                <UserCheck className="size-3" aria-hidden="true" />
                <span>{labels.profileTitle}</span>
              </span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground-secondary">
              <span>
                {labels.profileLanguage}:{" "}
                <strong>{preferredLanguage === "ml" ? "മലയാളം (ML)" : "English (EN)"}</strong>
              </span>
              {memberSinceIso ? (
                <span>
                  {labels.profileMemberSince}: <strong>{formatDate(memberSinceIso, locale)}</strong>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
          >
            <RefreshCw
              className={cn("size-3.5", refreshing && "animate-spin")}
              aria-hidden="true"
            />
            <span>{labels.historyRefresh}</span>
          </Button>
          <Link href="/services" className={buttonClassName({ variant: "accent", size: "sm" })}>
            <Sparkles className="size-3.5" aria-hidden="true" />
            <span>{labels.bookServiceCta}</span>
          </Link>
        </div>
      </Card>

      <div className="space-y-4">
        <h3 className="text-xl font-bold tracking-tight text-foreground">{labels.historyTitle}</h3>

        {orders.length === 0 ? (
          <EmptyState
            title={labels.historyEmptyTitle}
            description={labels.historyEmptyDesc}
            icon={<Layers className="size-5" aria-hidden="true" />}
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const title = order.serviceTitle[locale] || order.serviceTitle.en;
              return (
                <Card key={order.id} className="p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                    <div className="space-y-1 min-w-0">
                      {order.serviceId ? (
                        <Link
                          href={`/services/${order.serviceId}`}
                          className="text-base font-bold text-foreground hover:text-primary hover:underline"
                        >
                          {title}
                        </Link>
                      ) : (
                        <span className="text-base font-bold text-foreground">{title}</span>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground-muted">
                        <span>
                          {labels.colSubmitted}: {formatDate(order.createdAt, locale)}
                        </span>
                        {order.mobileNumber ? (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="size-3" aria-hidden="true" />
                            <span>{order.mobileNumber}</span>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold",
                          STATUS_BADGE_CLASSES[order.status],
                        )}
                      >
                        {labels.statusMap[order.status]}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold",
                          PAYMENT_BADGE_CLASSES[order.paymentStatus],
                        )}
                      >
                        {labels.paymentStatusLabel}: {labels.paymentMap[order.paymentStatus]}
                      </span>
                      {typeof order.quotedAmount === "number" ? (
                        <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                          {labels.quotedAmountLabel}: ₹{order.quotedAmount.toLocaleString("en-IN")}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {order.paymentNote ? (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
                      <span className="font-semibold">{labels.paymentNoteLabel}: </span>
                      <span>{order.paymentNote}</span>
                    </div>
                  ) : null}

                  <div className="space-y-2 text-sm">
                    <p className="font-medium text-foreground">{labels.colWorkNote}:</p>
                    <p className="text-foreground-secondary whitespace-pre-wrap leading-relaxed">
                      {order.workNote}
                    </p>
                  </div>

                  {(order.copies || order.dueDate || order.paperOrFinish) && (
                    <div className="flex flex-wrap gap-2 pt-1 text-xs">
                      {order.copies ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-muted px-2.5 py-1 text-foreground">
                          <Layers className="size-3.5 text-primary" aria-hidden="true" />
                          <span>
                            {labels.colCopies}: <strong>{order.copies}</strong>
                          </span>
                        </span>
                      ) : null}
                      {order.dueDate ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-muted px-2.5 py-1 text-foreground">
                          <Calendar className="size-3.5 text-accent" aria-hidden="true" />
                          <span>
                            {labels.colDueDate}:{" "}
                            <strong>{formatDate(order.dueDate, locale)}</strong>
                          </span>
                        </span>
                      ) : null}
                      {order.paperOrFinish ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-muted px-2.5 py-1 text-foreground">
                          <span>
                            {labels.colSpecs}: <strong>{order.paperOrFinish}</strong>
                          </span>
                        </span>
                      ) : null}
                    </div>
                  )}

                  {order.attachments.length > 0 ? (
                    <div className="flex flex-wrap gap-3 pt-1">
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

                  {order.adminNote || order.adminAttachments.length > 0 ? (
                    <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs sm:text-sm space-y-2">
                      <p className="font-semibold text-foreground">{labels.adminNoteLabel}:</p>
                      {order.adminNote ? (
                        <p className="text-foreground-secondary whitespace-pre-wrap">
                          {order.adminNote}
                        </p>
                      ) : null}
                      {order.adminAttachments.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {order.adminAttachments.map((att, idx) => {
                            const safeUrl = sanitizeExternalUrl(att.url);
                            if (!safeUrl) return null;
                            if (att.mimeType.startsWith("audio/")) {
                              return (
                                <audio
                                  key={`${order.id}-admin-att-${idx}`}
                                  controls
                                  preload="metadata"
                                  src={safeUrl}
                                  className="w-60 max-w-full h-8"
                                />
                              );
                            }
                            return (
                              <a
                                key={`${order.id}-admin-att-${idx}`}
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2 py-1 text-xs text-primary hover:underline"
                              >
                                <FileText className="size-3.5" aria-hidden="true" />
                                <span className="truncate max-w-44">{att.originalName}</span>
                              </a>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
