"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FormLangTab } from "./admin-types";

export function MalayalamStatusBadge({
  missing,
  missingLabel,
  readyLabel,
}: {
  missing: boolean;
  missingLabel: string;
  readyLabel: string;
}) {
  if (missing) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
        <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
        <span>{missingLabel}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
      <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{readyLabel}</span>
    </span>
  );
}

export function BilingualFormLangSwitch({
  activeLang,
  onChange,
  enLabel,
  mlLabel,
  tabsLabel,
  malayalamMissing,
  missingLabel,
  readyLabel,
}: {
  activeLang: FormLangTab;
  onChange: (lang: FormLangTab) => void;
  enLabel: string;
  mlLabel: string;
  tabsLabel: string;
  malayalamMissing: boolean;
  missingLabel: string;
  readyLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
      <div role="tablist" aria-label={tabsLabel} className="flex flex-nowrap gap-1 overflow-x-auto">
        {(
          [
            { key: "en" as const, label: enLabel },
            { key: "ml" as const, label: mlLabel },
          ] as const
        ).map((tab) => {
          const selected = activeLang === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onChange(tab.key)}
              className={cn(
                "relative shrink-0 whitespace-nowrap rounded-t-md px-3 py-2 text-sm transition-colors",
                selected
                  ? "text-primary font-semibold after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-accent"
                  : "text-foreground-secondary hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <MalayalamStatusBadge
        missing={malayalamMissing}
        missingLabel={missingLabel}
        readyLabel={readyLabel}
      />
    </div>
  );
}
