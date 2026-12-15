# Security Architecture & Verification Guide (`SECURITY.md`)

Thripura Offsets follows **OWASP Top 10** and **OWASP ASVS Level 2** defensive controls across authentication, input validation, media handling, chat, and API routes.

---

## Implemented Controls

### 1. Authentication, Sessions & Access Control

- **Password Hashing**: Argon2id (`@node-rs/argon2`) with common-password blocking and dummy verification timing equalization on non-existent accounts.
- **Session Management**: Auth.js JWT sessions stored in `httpOnly`, `SameSite=lax` cookies (`__Secure-authjs.session-token` in HTTPS production), per-login `jti` session rotation, and MongoDB `tokenVersion` verification so password resets invalidate active sessions immediately.
- **Role-Based Access Control (RBAC)**: `role` (`user` | `admin`) cannot be supplied on public registration (`.strict()` Zod schema). Admin access is checked both in `src/proxy.ts` AND inside every `/api/admin/*` route and Admin Server Component (`401`/`403`). Admins can only be promoted via CLI (`npm run make-admin -- email@example.com`).
- **IDOR & Origin Protection**: Private chat and work orders derive ownership from `session.user.id` server-side; all state-changing routes validate `verifySameOrigin(request)` against `Origin`/`Referer` + `Host`.

### 2. Input Validation & NoSQL Injection Prevention

- **Strict Zod Schemas (`.strict()`)**: Every API payload schema rejects unknown properties, enforces exact field bounds (`maxLength`, numeric ranges, 4-digit calendar years), and validates phone numbers, emails, Cloudinary public IDs (`no ..`), and `https://`-only external URLs.
- **Control Character & BiDi Protection**: `src/lib/validation/rules.ts` rejects ASCII control characters, null bytes, and Unicode BiDi override characters (`U+202A–U+202E`, `U+2066–U+2069`).
- **NoSQL Injection Guards**: `hasDisallowedKeys` recursively rejects `$` operator keys, `.` dotted keys, `__proto__`, `constructor`, `prototype`, and deeply nested payloads (`depth > 12` or `> 1000` nodes). Mongoose enforces `strict: true`, `sanitizeFilter: true`, explicit `$eq`, regex escaping (`escapeRegex`), ObjectId checks, and `maxTimeMS(5000)` query timeouts.

### 3. XSS, Clickjacking & Security Headers

- All user-generated text (chat messages, work notes, admin fields) is rendered via React escaping only (`whitespace-pre-wrap`), with `sanitizeExternalUrl()` rejecting `javascript:`, `data:`, and `vbscript:` links.
- `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (`microphone=(self)` for voice notes), `Content-Security-Policy` (`frame-ancestors 'none'; object-src 'none'; base-uri 'self'`), and `Strict-Transport-Security` (HTTPS production).

### 4. DoS, Rate Limiting & Media Security

- **Streaming Body Byte Cap**: `readTextWithLimit()` in `src/lib/security/sanitize.ts` cancels oversized JSON/text streams at 100 KB (`8 KB` on `/api/pusher/auth`) even without a `Content-Length` header (`413 Payload too large`).
- **Upload Pre-Checks & Magic Bytes**: `/api/admin/upload` and `/api/chat/upload` reject `> 5 MB` uploads before `formData()` buffering, validate file magic bytes (`detectImageMime` / `detectChatAttachmentMime`), strip client EXIF metadata, and use signed Cloudinary uploads.
- **Sliding-Window Rate Limiting**: `src/lib/security/rate-limit.ts` applies Upstash Redis (with bounded 10,000-key in-memory fallback) across login (`5/15min`), register (`5/hr`), forgot-password (`3/15min`), chat messages (`20/min`), work orders (`15/hr`), uploads (`15/10min`, `40/day`), and admin mutations.

---

## Automated Security Tests

Run `npm run test` to execute all security verification suites:

- `src/__tests__/auth-security.test.ts`: Argon2id hashing, Unicode name rules, role escalation rejection, constant-time tokens, NoSQL injection, oversized JSON, open-redirect blocks, CSRF origin checks, login rate limits.
- `src/__tests__/phase6-security.test.ts`: Chunked streaming `413` caps, deep-nesting DoS rejection, `.strict()` enforcement across schemas, dummy phone/date/URL/Cloudinary path rejections, upload cap pre-checks.
- `src/__tests__/phase5-chat.test.ts` & `src/__tests__/phase4-admin.test.ts`: Magic-byte checks (rejecting SVG/HTML/EXE), Pusher channel IDOR (`403`), admin RBAC (`403`).

---

## Pre-Launch & Edge Protection Checklist

- **Edge WAF / DDoS**: Application-level rate limiting stops per-user/IP abuse but cannot absorb volumetric network DDoS. Place **Cloudflare WAF / Bot Fight Mode** or **Vercel Firewall** in front of production custom domains.
- **MongoDB Atlas**: Use a dedicated least-privilege database user (`readWrite` on one DB), TLS enabled, and restrict Network Access as tightly as hosting allows.
- **Vulnerability Scanning**: Run an **OWASP ZAP** baseline/active scan against a staging preview URL and `npm audit` in CI before major releases.
