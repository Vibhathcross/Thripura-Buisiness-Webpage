import type { AppLocale } from "@/i18n/routing";

export type ParsedStructuredChatMessage =
  | {
      kind: "work_order";
      serviceTitle: string;
      mobile?: string;
      copies?: string;
      dueDate?: string;
      specs?: string;
      note: string;
    }
  | {
      kind: "order_update";
      serviceTitle: string;
      status: string;
      paymentStatus?: string;
      note: string;
    };

export function formatStructuredDueDate(raw: string, locale: AppLocale): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!match) return raw;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return raw;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function parseStructuredChatMessage(text: string): ParsedStructuredChatMessage | null {
  const lines = text.split(/\r?\n/);
  const header = (lines[0] ?? "").trim();

  const bookedMatch = /^\[Booked Work Order:\s*(.+?)\]$/.exec(header);
  if (bookedMatch?.[1]) {
    const serviceTitle = bookedMatch[1].trim();
    const restLines = lines.slice(1);
    const metaLine = (restLines[0] ?? "").trim();
    const hasMetaPrefix = /^(Mobile:|Copies:|Due Date:|Specs:)/i.test(metaLine);
    let mobile: string | undefined;
    let copies: string | undefined;
    let dueDate: string | undefined;
    let specs: string | undefined;

    if (hasMetaPrefix) {
      const segments = metaLine.split(/\s*•\s*/);
      for (const seg of segments) {
        const trimmedSeg = seg.trim();
        if (trimmedSeg.startsWith("Mobile:")) {
          mobile = trimmedSeg.slice("Mobile:".length).trim();
        } else if (trimmedSeg.startsWith("Copies:")) {
          copies = trimmedSeg.slice("Copies:".length).trim();
        } else if (trimmedSeg.startsWith("Due Date:")) {
          dueDate = trimmedSeg.slice("Due Date:".length).trim();
        } else if (trimmedSeg.startsWith("Specs:")) {
          specs = trimmedSeg.slice("Specs:".length).trim();
        }
      }
    }

    const note = (hasMetaPrefix ? restLines.slice(1) : restLines).join("\n").trim();
    return {
      kind: "work_order",
      serviceTitle,
      mobile,
      copies,
      dueDate,
      specs,
      note,
    };
  }

  const updateMatch = /^\[Order Update\s*[—-]\s*(.+?):\s*(.+?)\]$/.exec(header);
  if (updateMatch?.[1] && updateMatch[2]) {
    const serviceTitle = updateMatch[1].trim();
    const status = updateMatch[2].trim();
    const restLines = lines.slice(1);
    const firstRest = (restLines[0] ?? "").trim();
    let paymentStatus: string | undefined;
    let noteLines = restLines;
    if (firstRest.startsWith("Payment:")) {
      paymentStatus = firstRest.slice("Payment:".length).trim();
      noteLines = restLines.slice(1);
    }
    return {
      kind: "order_update",
      serviceTitle,
      status,
      paymentStatus,
      note: noteLines.join("\n").trim(),
    };
  }

  return null;
}
