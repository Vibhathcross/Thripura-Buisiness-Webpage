"use client";

import { MessageSquarePlus } from "lucide-react";
import { Button, buttonClassName } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export interface EnquireCtaProps {
  ctaLabel: string;
  isAdmin?: boolean;
  adminInboxLabel?: string;
}

export function EnquireCta({ ctaLabel, isAdmin = false, adminInboxLabel }: EnquireCtaProps) {
  if (isAdmin && adminInboxLabel) {
    return (
      <Link
        href="/admin/inbox"
        className={buttonClassName({ variant: "accent", size: "lg" })}
        data-testid="dashboard-enquire-btn"
      >
        <MessageSquarePlus className="size-4" aria-hidden="true" />
        <span>{adminInboxLabel}</span>
      </Link>
    );
  }

  return (
    <Button
      type="button"
      variant="accent"
      size="lg"
      onClick={() => window.dispatchEvent(new CustomEvent("thripura:open-chat"))}
      data-testid="dashboard-enquire-btn"
    >
      <MessageSquarePlus className="size-4" aria-hidden="true" />
      <span>{ctaLabel}</span>
    </Button>
  );
}
