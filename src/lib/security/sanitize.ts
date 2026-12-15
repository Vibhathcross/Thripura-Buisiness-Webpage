import { z } from "zod";

const MAX_JSON_BYTES_DEFAULT = 100 * 1024; // ~100 KB
const MAX_OBJECT_DEPTH = 12;
const MAX_INSPECTED_NODES = 1000;

interface InspectionBudget {
  nodes: number;
}

/**
 * Recursively rejects MongoDB operator keys ($...), dotted keys, prototype pollution keys,
 * and excessive nesting depth or node counts (anti-DoS).
 */
export function hasDisallowedKeys(
  value: unknown,
  depth = 0,
  budget: InspectionBudget = { nodes: 0 },
): boolean {
  if (depth > MAX_OBJECT_DEPTH) {
    return true;
  }
  if (value === null || typeof value !== "object") {
    return false;
  }

  budget.nodes += 1;
  if (budget.nodes > MAX_INSPECTED_NODES) {
    return true;
  }

  if (Array.isArray(value)) {
    if (value.length > MAX_INSPECTED_NODES) {
      return true;
    }
    return value.some((item) => hasDisallowedKeys(item, depth + 1, budget));
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_INSPECTED_NODES) {
    return true;
  }

  for (const [key, nested] of entries) {
    if (
      key.startsWith("$") ||
      key.includes(".") ||
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype"
    ) {
      return true;
    }
    if (hasDisallowedKeys(nested, depth + 1, budget)) {
      return true;
    }
  }
  return false;
}

export type SafeTextResult =
  { ok: true; text: string } | { ok: false; status: number; error: string };

/**
 * Streams a request body up to maxBytes so oversized or chunked payloads cannot exhaust memory.
 */
export async function readTextWithLimit(
  request: Request,
  maxBytes: number = MAX_JSON_BYTES_DEFAULT,
): Promise<SafeTextResult> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
  }

  if (!request.body) {
    let rawText: string;
    try {
      rawText = await request.text();
    } catch {
      return { ok: false, status: 400, error: "Invalid request body" };
    }
    if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large" };
    }
    return { ok: true, text: rawText };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, status: 413, error: "Payload too large" };
        }
        chunks.push(value);
      }
    }
  } catch {
    return { ok: false, status: 400, error: "Invalid request body" };
  }

  return { ok: true, text: Buffer.concat(chunks, totalBytes).toString("utf8") };
}

export type SafeJsonResult<T> =
  { ok: true; data: T } | { ok: false; status: number; error: string };

/**
 * Parses a JSON body with a strict streaming byte limit, NoSQL operator-key rejection, and Zod schema validation.
 */
export async function parseSafeJsonBody<TSchema extends z.ZodTypeAny>(
  request: Request,
  schema: TSchema,
  maxBytes: number = MAX_JSON_BYTES_DEFAULT,
): Promise<SafeJsonResult<z.infer<TSchema>>> {
  const rawResult = await readTextWithLimit(request, maxBytes);
  if (!rawResult.ok) {
    return rawResult;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawResult.text);
  } catch {
    return { ok: false, status: 400, error: "Malformed JSON" };
  }

  if (hasDisallowedKeys(parsedJson)) {
    return { ok: false, status: 400, error: "Invalid input structure" };
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    return {
      ok: false,
      status: 400,
      error: result.error.issues[0]?.message ?? "Validation failed",
    };
  }

  return { ok: true, data: result.data };
}

/**
 * Extracts client IP address cleanly from proxy headers.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "127.0.0.1";
}

/**
 * Prevents open-redirect attacks on callbackUrl by allowing only same-origin relative paths.
 */
export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}
