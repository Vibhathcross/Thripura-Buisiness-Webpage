"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastTone = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}

function ToastPopoverCard({
  toast,
  index,
  onDismiss,
  closeLabel,
}: {
  toast: ToastItem;
  index: number;
  onDismiss: (id: string) => void;
  closeLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Polyfill popover only when native support is missing
    if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
      el.classList.add(":popover-open");
      return;
    }

    try {
      el.setAttribute("popover", "manual");
      if (!el.matches(":popover-open")) {
        el.showPopover();
      }
    } catch {
      // Safe fallback if browser blocks top-layer showPopover
      el.removeAttribute("popover");
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!pausedRef.current) {
        onDismiss(toast.id);
      }
    }, 5500);
    return () => window.clearInterval(timer);
  }, [toast.id, onDismiss]);

  const Icon =
    toast.tone === "success" ? CheckCircle2 : toast.tone === "error" ? AlertCircle : Info;

  return (
    <div
      ref={ref}
      popover="manual"
      style={{ "--toast-index": String(index) } as React.CSSProperties}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      onFocus={() => {
        pausedRef.current = true;
      }}
      onBlur={() => {
        pausedRef.current = false;
      }}
      className={cn(
        "toast-popover pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-surface p-3.5 text-sm text-foreground shadow-lg",
        toast.tone === "success" && "border-success/40",
        toast.tone === "error" && "border-danger/40",
        toast.tone === "info" && "border-border-strong",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-4 shrink-0",
          toast.tone === "success" && "text-success",
          toast.tone === "error" && "text-danger",
          toast.tone === "info" && "text-primary",
        )}
      />
      <p className="flex-1 leading-snug text-foreground">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label={closeLabel}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-foreground-muted hover:bg-surface-muted hover:text-foreground cursor-pointer"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({
  children,
  closeLabel = "Close",
}: {
  children: ReactNode;
  closeLabel?: string;
}) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message: string, tone: ToastTone = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setLiveAnnouncement(message);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <p className="inclusively-hidden">Screen reader notifications</p>
      <div aria-live="polite" aria-atomic="true" className="inclusively-hidden">
        {liveAnnouncement}
      </div>
      <div
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,24rem)] flex-col gap-2.5"
      >
        {toasts.map((toast, idx) => (
          <ToastPopoverCard
            key={toast.id}
            toast={toast}
            index={idx}
            onDismiss={dismissToast}
            closeLabel={closeLabel}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
