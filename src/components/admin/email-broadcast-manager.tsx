"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, Send, Users } from "lucide-react";
import type { AdminEventDto, AdminOfferDto } from "@/lib/admin/serializers";
import type { AppLocale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/form-field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { hasUnsafeControlChars, isSafeRelativeOrHttpsUrl } from "@/lib/validation/rules";
import type { AdminLabels } from "./admin-types";

interface BroadcastHistoryItem {
  id: string;
  createdAt: string | null;
  details: {
    audience?: string;
    subject?: string;
    totalRecipients?: number;
    sentCount?: number;
    failedCount?: number;
  };
}

interface BroadcastStatsResponse {
  verifiedUsersCount: number;
  allUsersCount: number;
  provider: string;
  providerConfigured: boolean;
  recentBroadcasts: BroadcastHistoryItem[];
}

export function EmailBroadcastManager({
  locale,
  offers,
  events,
  labels,
}: {
  locale: AppLocale;
  offers: AdminOfferDto[];
  events: AdminEventDto[];
  labels: AdminLabels;
}) {
  const { showToast } = useToast();
  const [stats, setStats] = useState<BroadcastStatsResponse>({
    verifiedUsersCount: 0,
    allUsersCount: 0,
    provider: "resend",
    providerConfigured: true,
    recentBroadcasts: [],
  });
  const [audience, setAudience] = useState<"verified" | "all">("verified");
  const [includeAdminSelf, setIncludeAdminSelf] = useState(true);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<{
    sentCount: number;
    failedCount: number;
    totalRecipients: number;
    sampleErrors: string[];
  } | null>(null);

  const loadStats = useCallback(async () => {
    const res = await fetch("/api/admin/broadcast-email");
    if (!res.ok) return;
    const data = (await res.json()) as BroadcastStatsResponse;
    setStats(data);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/broadcast-email")
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as BroadcastStatsResponse;
        if (!cancelled) setStats(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const estimatedRecipients =
    (audience === "verified" ? stats.verifiedUsersCount : stats.allUsersCount) +
    (includeAdminSelf ? 1 : 0);

  const handleQuickFill = (value: string) => {
    if (!value) return;
    const [kind, id] = value.split(":");
    if (kind === "offer") {
      const offer = offers.find((o) => o.id === id);
      if (!offer) return;
      const title = (offer.title[locale] || offer.title.en).trim();
      const desc = (offer.description[locale] || offer.description.en).trim();
      setSubject(title);
      setMessage(desc ? `${title}\n\n${desc}` : title);
      setCtaLabel(locale === "ml" ? "ഓഫറുകൾ കാണുക" : "View Offer");
      setCtaUrl("/offers");
    } else if (kind === "event") {
      const evt = events.find((e) => e.id === id);
      if (!evt) return;
      const title = (evt.title[locale] || evt.title.en).trim();
      const desc = (evt.description[locale] || evt.description.en).trim();
      const venue = (evt.venue[locale] || evt.venue.en).trim();
      setSubject(title);
      setMessage([title, desc, venue ? `Venue: ${venue}` : ""].filter(Boolean).join("\n\n"));
      setCtaLabel(locale === "ml" ? "ഇവന്റുകൾ കാണുക" : "View Event");
      setCtaUrl("/events");
    }
  };

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim().length < 2 || subject.trim().length > 160) {
      showToast("Subject must be 2–160 characters.", "error");
      return;
    }
    if (message.trim().length < 5 || message.trim().length > 5000) {
      showToast("Message must be 5–5000 characters.", "error");
      return;
    }
    if (
      hasUnsafeControlChars(subject, { allowNewlines: false }) ||
      hasUnsafeControlChars(message, { allowNewlines: true })
    ) {
      showToast("Subject or message contains unsupported control characters.", "error");
      return;
    }
    if (!isSafeRelativeOrHttpsUrl(ctaUrl)) {
      showToast("CTA URL must start with / or https://", "error");
      return;
    }
    setConfirmOpen(true);
  };

  const handleSendBroadcast = async () => {
    setSending(true);
    try {
      const res = await fetch("/api/admin/broadcast-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          message: message.trim(),
          audience,
          includeAdminSelf,
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        sentCount?: number;
        failedCount?: number;
        totalRecipients?: number;
        sampleErrors?: string[];
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to send broadcast email");
      }

      const summary = {
        sentCount: data.sentCount ?? 0,
        failedCount: data.failedCount ?? 0,
        totalRecipients: data.totalRecipients ?? 0,
        sampleErrors: data.sampleErrors ?? [],
      };
      setLastResult(summary);
      setConfirmOpen(false);
      showToast(
        labels.emailSentResult
          .replace("{sent}", String(summary.sentCount))
          .replace("{failed}", String(summary.failedCount))
          .replace("{total}", String(summary.totalRecipients)),
        summary.sentCount > 0 ? "success" : "error",
      );
      void loadStats();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to send email broadcast", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-7 space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-primary">
            <Mail className="size-5 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-bold text-foreground">{labels.emailBroadcastTitle}</h2>
          </div>
          <p className="text-sm text-foreground-secondary">{labels.emailBroadcastSubtitle}</p>
        </div>

        <form onSubmit={handleOpenConfirm} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="broadcast-audience"
                className="flex items-center gap-1.5 text-sm font-medium text-foreground"
              >
                <Users className="size-4 text-primary" aria-hidden="true" />
                <span>{labels.emailAudienceLabel}</span>
              </label>
              <select
                id="broadcast-audience"
                value={audience}
                onChange={(e) => setAudience(e.target.value === "all" ? "all" : "verified")}
                className="h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-base sm:text-sm text-foreground"
              >
                <option value="verified">
                  {labels.emailAudienceVerified.replace(
                    "{count}",
                    String(stats.verifiedUsersCount),
                  )}
                </option>
                <option value="all">
                  {labels.emailAudienceAll.replace("{count}", String(stats.allUsersCount))}
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="broadcast-quick-fill"
                className="block text-sm font-medium text-foreground"
              >
                {labels.emailQuickFillLabel}
              </label>
              <select
                id="broadcast-quick-fill"
                defaultValue=""
                onChange={(e) => {
                  handleQuickFill(e.target.value);
                  e.target.value = "";
                }}
                className="h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-base sm:text-sm text-foreground"
              >
                <option value="">{labels.emailQuickFillPlaceholder}</option>
                {offers.map((offer) => (
                  <option key={`offer:${offer.id}`} value={`offer:${offer.id}`}>
                    [Offer] {offer.title[locale] || offer.title.en}
                  </option>
                ))}
                {events.map((evt) => (
                  <option key={`event:${evt.id}`} value={`event:${evt.id}`}>
                    [Event] {evt.title[locale] || evt.title.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm text-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeAdminSelf}
              onChange={(e) => setIncludeAdminSelf(e.target.checked)}
              className="size-4 rounded border-border-strong accent-primary"
            />
            <span>{labels.emailIncludeAdminLabel}</span>
          </label>

          <Input
            label={labels.emailSubjectLabel}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={labels.emailSubjectPlaceholder}
            maxLength={160}
            required
          />

          <Textarea
            label={labels.emailMessageLabel}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={labels.emailMessagePlaceholder}
            rows={7}
            maxLength={5000}
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={labels.emailCtaLabelLabel}
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder={labels.emailCtaLabelPlaceholder}
              maxLength={80}
            />
            <Input
              label={labels.emailCtaUrlLabel}
              value={ctaUrl}
              onChange={(e) => setCtaUrl(e.target.value)}
              placeholder="/offers"
              maxLength={400}
            />
          </div>

          {lastResult ? (
            <div
              role="status"
              className="rounded-xl border border-border bg-surface-subtle p-4 text-sm space-y-1.5"
            >
              <p className="font-semibold text-foreground">
                {labels.emailSentResult
                  .replace("{sent}", String(lastResult.sentCount))
                  .replace("{failed}", String(lastResult.failedCount))
                  .replace("{total}", String(lastResult.totalRecipients))}
              </p>
              {lastResult.sampleErrors.length > 0 ? (
                <p className="text-xs text-danger">{lastResult.sampleErrors.join(" | ")}</p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-border">
            <Button type="submit" variant="accent" size="lg" disabled={sending}>
              <Send className="size-4" aria-hidden="true" />
              <span>{sending ? labels.emailSendingButton : labels.emailSendButton}</span>
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-bold text-foreground">{labels.emailHistoryTitle}</h3>
        {stats.recentBroadcasts.length === 0 ? (
          <p className="text-sm text-foreground-muted">{labels.emailHistoryEmpty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {stats.recentBroadcasts.map((entry) => (
              <li
                key={entry.id}
                className="py-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground truncate">
                    {entry.details.subject || "—"}
                  </p>
                  <p className="text-xs text-foreground-secondary">
                    Sent {entry.details.sentCount ?? 0} / {entry.details.totalRecipients ?? 0} •
                    Audience: {entry.details.audience ?? "verified"}
                  </p>
                </div>
                <span className="text-xs text-foreground-muted shrink-0">
                  {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={confirmOpen}
        onClose={() => {
          if (!sending) setConfirmOpen(false);
        }}
        title={labels.emailConfirmTitle}
        closeLabel={labels.close}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={sending}
              onClick={() => setConfirmOpen(false)}
            >
              {labels.cancel}
            </Button>
            <Button
              type="button"
              variant="accent"
              size="sm"
              disabled={sending}
              onClick={() => void handleSendBroadcast()}
            >
              <Send className="size-4" aria-hidden="true" />
              <span>{sending ? labels.emailSendingButton : labels.emailConfirmSend}</span>
            </Button>
          </>
        }
      >
        <p className="text-sm text-foreground-secondary leading-relaxed">
          {labels.emailConfirmDesc
            .replace("{subject}", subject.trim())
            .replace("{count}", String(estimatedRecipients))}
        </p>
      </Modal>
    </div>
  );
}
