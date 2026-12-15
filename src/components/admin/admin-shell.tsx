"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Calendar,
  ClipboardList,
  ExternalLink,
  History,
  Image as ImageIcon,
  Layers,
  Mail,
  MessageSquare,
  Tag,
  Users,
} from "lucide-react";
import type { AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { buttonClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatLabels } from "@/components/chat/chat-types";
import type { AdminInitialData, AdminLabels } from "./admin-types";
import { BannersManager } from "./banners-manager";
import { CatalogManager } from "./catalog-manager";
import { EmailBroadcastManager } from "./email-broadcast-manager";
import { AdminInboxManager } from "./inbox-manager";
import { SettingsManager } from "./settings-manager";
import { AuditLogPanel, UsersPanel } from "./users-audit-panels";
import { WorkOrdersManager } from "./work-orders-manager";

type AdminTabKey =
  | "banners"
  | "services"
  | "offers"
  | "events"
  | "orders"
  | "inbox"
  | "emails"
  | "settings"
  | "users"
  | "audit";

export function AdminShell({
  locale,
  initialTab = "banners",
  initialUnreadCount = 0,
  initialData,
  labels,
  chatLabels,
}: {
  locale: AppLocale;
  initialTab?: AdminTabKey;
  initialUnreadCount?: number;
  initialData: AdminInitialData;
  labels: AdminLabels;
  chatLabels: ChatLabels;
}) {
  const [activeTab, setActiveTab] = useState<AdminTabKey>(initialTab);
  const [unreadInboxCount, setUnreadInboxCount] = useState(initialUnreadCount);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const tabs: Array<{
    key: AdminTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { key: "banners", label: labels.tabBanners, icon: ImageIcon },
    { key: "services", label: labels.tabServices, icon: Layers },
    { key: "offers", label: labels.tabOffers, icon: Tag },
    { key: "events", label: labels.tabEvents, icon: Calendar },
    { key: "orders", label: labels.tabOrders, icon: ClipboardList },
    { key: "inbox", label: labels.tabInbox, icon: MessageSquare, badge: unreadInboxCount },
    { key: "emails", label: labels.tabEmails, icon: Mail },
    { key: "settings", label: labels.tabSettings, icon: Building2 },
    { key: "users", label: labels.tabUsers, icon: Users },
    { key: "audit", label: labels.tabAudit, icon: History },
  ];

  const selectTab = (index: number) => {
    const next = tabs[index];
    if (!next) return;
    setActiveTab(next.key);
    const el = tabRefs.current[index];
    el?.focus();
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      selectTab((idx + 1) % tabs.length);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectTab((idx - 1 + tabs.length) % tabs.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      selectTab(0);
    } else if (e.key === "End") {
      e.preventDefault();
      selectTab(tabs.length - 1);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {labels.pageTitle}
          </h1>
          <p className="text-sm text-foreground-secondary max-w-2xl">{labels.pageSubtitle}</p>
        </div>

        <Link
          href="/"
          className={buttonClassName({ variant: "outline", size: "md", className: "shrink-0" })}
        >
          <span>{labels.viewPublicSite}</span>
          <ExternalLink className="size-4 opacity-75" aria-hidden="true" />
        </Link>
      </div>

      {!initialData.cloudinaryConfigured ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-950 dark:text-amber-200"
        >
          <AlertTriangle className="size-5 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold">{labels.cloudinaryMissingTitle}</p>
            <p className="opacity-90">{labels.cloudinaryMissingDesc}</p>
          </div>
        </div>
      ) : null}

      <div className="border-b border-border">
        <div
          role="tablist"
          aria-label={labels.pageTitle}
          className="flex flex-nowrap gap-1 overflow-x-auto pb-px scroll-smooth"
        >
          {tabs.map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`admin-tab-${tab.key}`}
                type="button"
                role="tab"
                tabIndex={selected ? 0 : -1}
                aria-selected={selected}
                onClick={() => selectTab(idx)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={cn(
                  "relative inline-flex shrink-0 whitespace-nowrap items-center gap-2 px-3.5 py-2.5 text-sm transition-colors",
                  selected
                    ? "text-primary font-semibold after:absolute after:inset-x-0 after:bottom-0 after:border-b-3 after:border-accent"
                    : "text-foreground-secondary hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {typeof tab.badge === "number" && tab.badge > 0 ? (
                  <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] font-bold text-white">
                    {tab.badge > 99 ? "99+" : tab.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-banners" hidden={activeTab !== "banners"}>
        {activeTab === "banners" ? (
          <BannersManager
            initialItems={initialData.banners}
            cloudinaryConfigured={initialData.cloudinaryConfigured}
            labels={labels}
          />
        ) : null}
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-services" hidden={activeTab !== "services"}>
        {activeTab === "services" ? (
          <CatalogManager
            kind="services"
            initialItems={initialData.services}
            cloudinaryConfigured={initialData.cloudinaryConfigured}
            labels={labels}
          />
        ) : null}
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-offers" hidden={activeTab !== "offers"}>
        {activeTab === "offers" ? (
          <CatalogManager
            kind="offers"
            initialItems={initialData.offers}
            cloudinaryConfigured={initialData.cloudinaryConfigured}
            labels={labels}
          />
        ) : null}
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-events" hidden={activeTab !== "events"}>
        {activeTab === "events" ? (
          <CatalogManager
            kind="events"
            initialItems={initialData.events}
            cloudinaryConfigured={initialData.cloudinaryConfigured}
            labels={labels}
          />
        ) : null}
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-orders" hidden={activeTab !== "orders"}>
        {activeTab === "orders" ? <WorkOrdersManager locale={locale} labels={labels} /> : null}
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-inbox" hidden={activeTab !== "inbox"}>
        {activeTab === "inbox" ? (
          <AdminInboxManager
            locale={locale}
            labels={chatLabels}
            onUnreadChange={setUnreadInboxCount}
          />
        ) : null}
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-emails" hidden={activeTab !== "emails"}>
        {activeTab === "emails" ? (
          <EmailBroadcastManager
            locale={locale}
            offers={initialData.offers}
            events={initialData.events}
            labels={labels}
          />
        ) : null}
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-settings" hidden={activeTab !== "settings"}>
        {activeTab === "settings" ? (
          <SettingsManager initialSettings={initialData.settings} labels={labels} />
        ) : null}
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-users" hidden={activeTab !== "users"}>
        {activeTab === "users" ? <UsersPanel labels={labels} /> : null}
      </div>

      <div role="tabpanel" aria-labelledby="admin-tab-audit" hidden={activeTab !== "audit"}>
        {activeTab === "audit" ? <AuditLogPanel labels={labels} /> : null}
      </div>
    </div>
  );
}
