import { buildWhatsappUrl, sanitizeExternalUrl } from "@/lib/security/urls";

// Rejects ASCII control characters (\u0000-\u001F, \u007F) and Unicode BiDi override controls.
// Newlines (\r, \n) are allowed only when allowNewlines is true.
const CONTROL_CHARS_NO_NEWLINES = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;
const CONTROL_CHARS_ALLOW_NEWLINES =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;

export const UNICODE_PERSON_NAME_REGEX = /^[\p{L}\p{M}\s.'-]+$/u;
export const EMAIL_ADDRESS_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_CHARS_REGEX = /^[+\d\s()-]{7,25}$/;
export const CLOUDINARY_PUBLIC_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9/_-]{0,299}$/;

export function hasUnsafeControlChars(
  value: string,
  options: { allowNewlines?: boolean } = {},
): boolean {
  if (!value) return false;
  return options.allowNewlines
    ? CONTROL_CHARS_ALLOW_NEWLINES.test(value)
    : CONTROL_CHARS_NO_NEWLINES.test(value);
}

export function isValidCloudinaryPublicId(value: string): boolean {
  if (!CLOUDINARY_PUBLIC_ID_REGEX.test(value)) return false;
  if (value.includes("..") || value.includes("//") || value.endsWith("/")) return false;
  return true;
}

export function isValidUnicodeName(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 120) return false;
  if (hasUnsafeControlChars(trimmed, { allowNewlines: false })) return false;
  return UNICODE_PERSON_NAME_REGEX.test(trimmed);
}

export function isValidEmailAddress(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254) return false;
  if (hasUnsafeControlChars(trimmed, { allowNewlines: false })) return false;
  return EMAIL_ADDRESS_REGEX.test(trimmed);
}

export function validatePhoneNumber(
  raw: string,
): { ok: true; normalized: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Mobile number is required (7–15 digits)." };
  }
  if (hasUnsafeControlChars(trimmed, { allowNewlines: false })) {
    return { ok: false, error: "Phone number contains unsupported characters." };
  }
  const digits = trimmed.replace(/\D/g, "");
  if (!PHONE_CHARS_REGEX.test(trimmed) || digits.length < 7 || digits.length > 15) {
    return { ok: false, error: "Enter a valid mobile number (7–15 digits, e.g. +91 9876543210)." };
  }
  if (/^(\d)\1+$/.test(digits)) {
    return {
      ok: false,
      error: "Enter a valid mobile number (repeated dummy digits are not allowed).",
    };
  }
  return { ok: true, normalized: trimmed };
}

export function validateWhatsappInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (hasUnsafeControlChars(trimmed, { allowNewlines: false })) return false;
  return buildWhatsappUrl(trimmed) !== null;
}

export function isValidCalendarYearDate(
  raw: string | null | undefined,
  options: { minYear?: number; maxYear?: number } = {},
): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return false;
  const year = new Date(parsed).getUTCFullYear();
  const minYear = options.minYear ?? 1900;
  const maxYear = options.maxYear ?? 2100;
  return year >= minYear && year <= maxYear;
}

export function isSafeRelativeOrHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (hasUnsafeControlChars(trimmed, { allowNewlines: false })) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  }
  return sanitizeExternalUrl(trimmed) !== null;
}
