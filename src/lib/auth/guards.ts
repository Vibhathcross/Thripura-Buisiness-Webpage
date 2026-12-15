import { redirect } from "next/navigation";
import { connection, NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import type { SupportedLanguage, UserRole } from "@/lib/db/models";

export const REGISTERED_COOKIE_NAME = "thripura_registered";

/**
 * Sets a long-lived non-secret marker cookie so landing/CTA buttons stop showing "Register Now"
 * once a visitor has already registered or verified on this browser.
 */
export function attachRegisteredCookie(response: NextResponse): NextResponse {
  const isHttpsProd =
    process.env.NODE_ENV === "production" &&
    (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");
  response.cookies.set(REGISTERED_COOKIE_NAME, "1", {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: isHttpsProd,
  });
  return response;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: UserRole;
  preferredLanguage: SupportedLanguage;
}

/**
 * Returns the authenticated user if a valid non-expired session exists, else null.
 */
export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  await connection().catch(() => undefined);
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }
  const expiresMs = Date.parse(session.expires);
  if (Number.isFinite(expiresMs) && expiresMs <= Date.now()) {
    return null;
  }
  return session.user as AuthenticatedUser;
}

/**
 * Page-level Server Component guard requiring any authenticated user.
 */
export async function requirePageAuth(locale: string): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(`/${locale}/login`);
  }
  return user;
}

/**
 * Page-level Server Component guard requiring an admin user.
 */
export async function requirePageAdmin(locale: string): Promise<AuthenticatedUser> {
  const user = await requirePageAuth(locale);
  if (user.role !== "admin") {
    redirect(`/${locale}/dashboard`);
  }
  return user;
}

/**
 * API route guard returning 401 if unauthenticated.
 */
export async function requireApiAuth(): Promise<
  { ok: true; user: AuthenticatedUser } | { ok: false; response: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { ok: true, user };
}

/**
 * API route guard returning 401 if unauthenticated or 403 if non-admin.
 */
export async function requireApiAdmin(): Promise<
  { ok: true; user: AuthenticatedUser } | { ok: false; response: NextResponse }
> {
  const authResult = await requireApiAuth();
  if (!authResult.ok) {
    return authResult;
  }
  if (authResult.user.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return authResult;
}
