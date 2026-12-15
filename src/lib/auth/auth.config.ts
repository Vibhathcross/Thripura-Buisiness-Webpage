import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import type { SupportedLanguage, UserRole } from "@/lib/db/models";

declare module "next-auth" {
  interface User {
    role?: UserRole;
    preferredLanguage?: SupportedLanguage;
    tokenVersion?: number;
    rememberMe?: boolean;
  }

  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      image?: string | null;
      role: UserRole;
      preferredLanguage: SupportedLanguage;
    };
  }
}

/**
 * Lightweight Auth.js base config (safe to import in proxy/middleware).
 */
export const authConfig: NextAuthConfig = {
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // Upper bound for "Remember me"; non-remembered sessions expire at 24h in JWT callback
    updateAge: 60 * 60, // Rotate/refresh JWT every hour of activity
  },
  pages: {
    signIn: "/en/login",
    error: "/en/login",
  },
  cookies: (() => {
    const isHttpsProduction =
      process.env.NODE_ENV === "production" &&
      (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://");
    return {
      sessionToken: {
        name: isHttpsProduction ? "__Secure-authjs.session-token" : "authjs.session-token",
        options: {
          httpOnly: true,
          sameSite: "lax" as const,
          path: "/",
          secure: isHttpsProduction,
        },
      },
    };
  })(),
  providers: [
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            authorization: {
              params: {
                prompt: "select_account",
              },
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role ?? "user";
        token.preferredLanguage = user.preferredLanguage ?? "en";
        token.tokenVersion = user.tokenVersion ?? 0;
        const rememberMe = Boolean(user.rememberMe);
        token.rememberMe = rememberMe;
        token.sessionExp = Date.now() + (rememberMe ? 30 * 24 * 3600 * 1000 : 24 * 3600 * 1000);
      }
      return token;
    },
    session({ session, token }) {
      if (
        !token ||
        !token.sub ||
        (typeof token.sessionExp === "number" && Date.now() > token.sessionExp)
      ) {
        return { ...session, expires: new Date(0).toISOString() };
      }

      session.user = {
        ...session.user,
        id: token.sub,
        name: typeof token.name === "string" ? token.name : (session.user?.name ?? ""),
        email: typeof token.email === "string" ? token.email : (session.user?.email ?? ""),
        role: (token.role as UserRole | undefined) ?? "user",
        preferredLanguage: (token.preferredLanguage as SupportedLanguage | undefined) ?? "en",
      };
      return session;
    },
  },
};
