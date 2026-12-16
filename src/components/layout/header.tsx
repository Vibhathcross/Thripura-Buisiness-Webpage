"use client";

import { useEffect, useRef } from "react";
import { signOut } from "next-auth/react";
import { LayoutDashboard, LogOut, Menu, Printer, Shield } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { UserRole } from "@/lib/db/models";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Button, buttonClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface HeaderLabels {
  brandName: string;
  menu: string;
  home: string;
  services: string;
  offers: string;
  events: string;
  contact: string;
  login: string;
  register: string;
  dashboard: string;
  admin: string;
  logout: string;
  switchLanguage: string;
  switchToDark: string;
  switchToLight: string;
}

export interface HeaderSessionUser {
  name: string;
  role: UserRole;
}

export function Header({
  locale,
  labels,
  user = null,
}: {
  locale: AppLocale;
  labels: HeaderLabels;
  user?: HeaderSessionUser | null;
}) {
  const pathname = usePathname();
  const menuRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
      void import("@oddbird/popover-polyfill").catch(() => {});
    }
  }, []);

  const closeMobileMenu = () => {
    const el = menuRef.current;
    if (el && el.matches(":popover-open")) {
      try {
        el.hidePopover();
      } catch {
        // Ignore if not open
      }
    }
  };

  const handleMobileNavClick = () => {
    setTimeout(closeMobileMenu, 50);
  };

  const handleLogout = async () => {
    closeMobileMenu();
    await signOut({ callbackUrl: `/${locale}/login` });
  };

  const navItems = [
    { href: "/", label: labels.home, active: pathname === "/" },
    { href: "/services", label: labels.services, active: pathname.startsWith("/services") },
    { href: "/offers", label: labels.offers, active: pathname.startsWith("/offers") },
    { href: "/events", label: labels.events, active: pathname.startsWith("/events") },
    { href: "/contact", label: labels.contact, active: pathname.startsWith("/contact") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-(--bg-header) backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex min-w-0 flex-1 items-center gap-1.5 text-foreground hover:opacity-90 sm:flex-initial sm:shrink-0 sm:gap-2.5"
        >
          <span className="flex size-8 sm:size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Printer className="size-4 sm:size-5" aria-hidden="true" />
          </span>
          <span className="truncate sm:overflow-visible text-sm sm:text-base lg:text-lg font-bold tracking-tight">
            {labels.brandName}
          </span>
        </Link>

        {/* Desktop inline navigation */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
          <ul className="flex items-center gap-1">
            {navItems.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap",
                    item.active
                      ? "bg-primary/10 text-primary font-semibold underline decoration-accent decoration-2 underline-offset-4"
                      : "text-foreground-secondary hover:bg-surface-muted hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LanguageToggle locale={locale} ariaLabel={labels.switchLanguage} />
          <ThemeToggle
            switchToDarkLabel={labels.switchToDark}
            switchToLightLabel={labels.switchToLight}
          />

          {user ? (
            <div className="hidden sm:flex items-center gap-1.5">
              <Link
                href="/dashboard"
                aria-current={pathname.startsWith("/dashboard") ? "page" : undefined}
                className={buttonClassName({ variant: "outline", size: "sm" })}
              >
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                <span>{labels.dashboard}</span>
              </Link>
              {user.role === "admin" ? (
                <Link
                  href="/admin"
                  aria-current={pathname.startsWith("/admin") ? "page" : undefined}
                  className={buttonClassName({ variant: "primary", size: "sm" })}
                >
                  <Shield className="size-3.5" aria-hidden="true" />
                  <span>{labels.admin}</span>
                </Link>
              ) : null}
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="size-3.5" aria-hidden="true" />
                <span>{labels.logout}</span>
              </Button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link href="/login" className={buttonClassName({ variant: "ghost", size: "sm" })}>
                {labels.login}
              </Link>
              <Link href="/register" className={buttonClassName({ variant: "accent", size: "sm" })}>
                {labels.register}
              </Link>
            </div>
          )}

          {/* Mobile & tablet popover menu */}
          <div className="lg:hidden">
            <button
              type="button"
              popoverTarget="mobile-site-menu"
              popoverTargetAction="toggle"
              aria-controls="mobile-site-menu"
              aria-label={labels.menu}
              className="inline-flex size-10 sm:size-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer"
            >
              <Menu className="size-4" aria-hidden="true" />
            </button>

            <ul
              ref={menuRef}
              id="mobile-site-menu"
              popover="auto"
              className="fixed inset-auto top-18 right-3 m-0 max-h-[calc(100dvh-5rem)] overflow-y-auto w-[min(86vw,20rem)] rounded-2xl border border-border bg-surface p-3 shadow-2xl space-y-1"
            >
              {navItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={handleMobileNavClick}
                    aria-current={item.active ? "page" : undefined}
                    className={cn(
                      "min-h-11 flex items-center rounded-lg px-3 py-2.5 text-sm font-medium",
                      item.active
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-foreground hover:bg-surface-muted",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {user ? (
                <li className="border-t border-border pt-2 mt-2 space-y-1.5">
                  <Link
                    href="/dashboard"
                    onClick={handleMobileNavClick}
                    className={buttonClassName({
                      variant: "outline",
                      size: "md",
                      className: "w-full justify-start",
                    })}
                  >
                    <LayoutDashboard className="size-4" aria-hidden="true" />
                    <span>{labels.dashboard}</span>
                  </Link>
                  {user.role === "admin" ? (
                    <Link
                      href="/admin"
                      onClick={handleMobileNavClick}
                      className={buttonClassName({
                        variant: "primary",
                        size: "md",
                        className: "w-full justify-start",
                      })}
                    >
                      <Shield className="size-4" aria-hidden="true" />
                      <span>{labels.admin}</span>
                    </Link>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="md"
                    onClick={handleLogout}
                    className="w-full justify-start text-danger"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    <span>{labels.logout}</span>
                  </Button>
                </li>
              ) : (
                <li className="border-t border-border pt-2 mt-2 flex gap-2">
                  <Link
                    href="/login"
                    onClick={handleMobileNavClick}
                    className={buttonClassName({
                      variant: "outline",
                      size: "md",
                      className: "flex-1",
                    })}
                  >
                    {labels.login}
                  </Link>
                  <Link
                    href="/register"
                    onClick={handleMobileNavClick}
                    className={buttonClassName({
                      variant: "accent",
                      size: "md",
                      className: "flex-1",
                    })}
                  >
                    {labels.register}
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </header>
  );
}
