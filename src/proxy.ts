import NextAuth from "next-auth";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "./lib/auth/auth.config";
import { routing, type AppLocale } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);
const { auth: proxyAuth } = NextAuth(authConfig);

function extractLocaleAndPath(pathname: string): {
  locale: AppLocale;
  subPath: string;
} {
  const segments = pathname.split("/").filter(Boolean);
  const first = segments[0];
  if (first === "en" || first === "ml") {
    const rest = `/${segments.slice(1).join("/")}`;
    return { locale: first, subPath: rest === "/" ? "/" : rest };
  }
  return { locale: routing.defaultLocale, subPath: pathname };
}

function getActiveProxyUser(
  auth: { user?: { role?: string }; expires?: string } | null | undefined,
) {
  if (!auth?.user) return null;
  if (auth.expires) {
    const expMs = Date.parse(auth.expires);
    if (Number.isFinite(expMs) && expMs <= Date.now()) {
      return null;
    }
  }
  return auth.user;
}

/**
 * Next.js 16 Proxy handling:
 * 1. API admin route early role guard (/api/admin/* -> 401/403)
 * 2. next-intl locale detection & NEXT_LOCALE cookie persistence
 * 3. Protected page guards for /dashboard and /admin
 */
export const proxy = proxyAuth((request) => {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/admin")) {
    const user = getActiveProxyUser(request.auth);
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  const response = handleI18nRouting(request as NextRequest);
  const { locale, subPath } = extractLocaleAndPath(pathname);

  const activeUser = getActiveProxyUser(request.auth);
  const isDashboard = subPath === "/dashboard" || subPath.startsWith("/dashboard/");
  const isAdmin = subPath === "/admin" || subPath.startsWith("/admin/");
  const isGuestOnlyAuthPage = subPath === "/login" || subPath === "/register";

  if ((isDashboard || isAdmin) && !activeUser) {
    const loginUrl = new URL(`/${locale}/login`, request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdmin && activeUser && activeUser.role !== "admin") {
    return NextResponse.redirect(new URL(`/${locale}/dashboard`, request.url));
  }

  if (isGuestOnlyAuthPage && activeUser) {
    return NextResponse.redirect(new URL(`/${locale}/dashboard`, request.url));
  }

  if (activeUser && !request.cookies.get("thripura_registered")) {
    const isHttpsProd =
      process.env.NODE_ENV === "production" &&
      (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");
    response.cookies.set("thripura_registered", "1", {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      httpOnly: true,
      secure: isHttpsProd,
    });
  }

  return response;
});

export const config = {
  matcher: ["/api/admin/:path*", "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
