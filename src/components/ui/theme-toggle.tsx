"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "thripura-color-scheme";
const THEME_EVENT = "thripura-theme-change";

function getSnapshot(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  if (document.documentElement.classList.contains("dark")) return "dark";
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  return meta?.content === "dark" ? "dark" : "light";
}

function getServerSnapshot(): "light" | "dark" {
  return "light";
}

function applyScheme(scheme: "light" | "dark"): void {
  document.documentElement.classList.toggle("dark", scheme === "dark");
  document.documentElement.style.colorScheme = scheme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", scheme);
  }
}

function subscribe(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      const next = event.newValue === "dark" ? "dark" : "light";
      applyScheme(next);
      callback();
    }
  };
  const handleLocalChange = () => callback();

  window.addEventListener("storage", handleStorage);
  window.addEventListener(THEME_EVENT, handleLocalChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(THEME_EVENT, handleLocalChange);
  };
}

export function ThemeToggle({
  switchToDarkLabel,
  switchToLightLabel,
}: {
  switchToDarkLabel: string;
  switchToLightLabel: string;
}) {
  const scheme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const handleToggle = () => {
    const next: "light" | "dark" = scheme === "dark" ? "light" : "dark";
    applyScheme(next);
    try {
      if (next === "dark") {
        localStorage.setItem(STORAGE_KEY, "dark");
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={scheme === "dark" ? switchToLightLabel : switchToDarkLabel}
      title={scheme === "dark" ? switchToLightLabel : switchToDarkLabel}
      className="inline-flex size-10 sm:size-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted cursor-pointer transition-colors"
    >
      <span className="theme-icon-dark items-center justify-center">
        <Moon className="size-4" aria-hidden="true" />
      </span>
      <span className="theme-icon-light items-center justify-center">
        <Sun className="size-4" aria-hidden="true" />
      </span>
    </button>
  );
}
