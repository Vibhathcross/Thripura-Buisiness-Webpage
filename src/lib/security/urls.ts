/**
 * Validates that an external URL uses https:// (or http:// for explicit localhost)
 * and rejects javascript:, data:, vbscript:, or malformed URLs.
 */
export function sanitizeExternalUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Normalizes a WhatsApp number or wa.me URL into a safe https://wa.me/... link.
 */
export function buildWhatsappUrl(
  rawWhatsappOrPhone: string | undefined | null,
  prefillMessage?: string,
): string | null {
  if (!rawWhatsappOrPhone) return null;
  const trimmed = rawWhatsappOrPhone.trim();
  if (!trimmed) return null;

  let digits = "";
  if (trimmed.startsWith("https://wa.me/") || trimmed.startsWith("https://api.whatsapp.com/")) {
    const safeUrl = sanitizeExternalUrl(trimmed);
    if (!safeUrl) return null;
    if (prefillMessage) {
      const u = new URL(safeUrl);
      if (!u.searchParams.has("text")) {
        u.searchParams.set("text", prefillMessage);
      }
      return u.toString();
    }
    return safeUrl;
  }

  digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return null;
  }

  // Default India country code if a 10-digit local mobile number is provided
  if (digits.length === 10) {
    digits = `91${digits}`;
  }

  const base = `https://wa.me/${digits}`;
  if (prefillMessage) {
    return `${base}?text=${encodeURIComponent(prefillMessage)}`;
  }
  return base;
}

export function buildTelHref(rawPhone: string | undefined | null): string | null {
  if (!rawPhone) return null;
  const cleaned = rawPhone.replace(/[^\d+\-\s()]/g, "").trim();
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 6 || digits.length > 15) return null;
  return `tel:${cleaned.replace(/\s+/g, "")}`;
}

export function buildMailtoHref(rawEmail: string | undefined | null): string | null {
  if (!rawEmail) return null;
  const trimmed = rawEmail.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return `mailto:${trimmed}`;
}
