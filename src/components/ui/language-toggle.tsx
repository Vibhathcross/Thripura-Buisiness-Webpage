"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export function LanguageToggle({ locale, ariaLabel }: { locale: AppLocale; ariaLabel: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const switchTo = (nextLocale: AppLocale) => {
    if (nextLocale === locale) return;
    document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    startTransition(() => {
      router.replace(pathname, { locale: nextLocale });
    });
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex h-8 sm:h-9 items-center rounded-lg border border-border bg-surface-muted p-0.5 text-[11px] sm:text-xs font-semibold"
    >
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchTo("en")}
        aria-pressed={locale === "en"}
        className={cn(
          "h-6.5 sm:h-7 rounded-md px-2 sm:px-2.5 transition-colors cursor-pointer",
          locale === "en"
            ? "bg-primary text-primary-foreground shadow-xs"
            : "text-foreground-secondary hover:text-foreground",
        )}
      >
        EN
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchTo("ml")}
        aria-pressed={locale === "ml"}
        className={cn(
          "h-6.5 sm:h-7 rounded-md px-2 sm:px-2.5 transition-colors cursor-pointer font-malayalam",
          locale === "ml"
            ? "bg-primary text-primary-foreground shadow-xs"
            : "text-foreground-secondary hover:text-foreground",
        )}
      >
        മലയാളം
      </button>
    </div>
  );
}
