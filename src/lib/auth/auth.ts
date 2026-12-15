import crypto from "node:crypto";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { connectDB } from "@/lib/db/mongoose";
import { AccountModel, UserModel, type SupportedLanguage, type UserRole } from "@/lib/db/models";
import { verifyDummyPassword, verifyPassword } from "@/lib/auth/password";
import { loginCredentialsSchema } from "@/lib/auth/schemas";
import { authConfig } from "@/lib/auth/auth.config";
import {
  checkLoginRateLimit,
  clearLoginFailureSignal,
  getLoginFailureSignal,
  recordLoginFailureSignal,
} from "@/lib/security/rate-limit";
import { getClientIp, hasDisallowedKeys } from "@/lib/security/sanitize";
import { verifyTurnstileToken } from "@/lib/security/turnstile";
import { sendSignInNotificationEmail } from "@/lib/email/mailer";
import { getEnv } from "@/lib/env";

class InvalidLoginError extends CredentialsSignin {
  constructor(code = "invalid_credentials") {
    super();
    this.code = code;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    ...(authConfig.providers ?? []),
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        rememberMe: { label: "Remember Me", type: "text" },
        turnstileToken: { label: "Turnstile Token", type: "text" },
      },
      async authorize(rawCredentials, request) {
        if (hasDisallowedKeys(rawCredentials)) {
          throw new InvalidLoginError("invalid_credentials");
        }

        const parsed = loginCredentialsSchema.safeParse({
          email: typeof rawCredentials?.email === "string" ? rawCredentials.email : "",
          password: typeof rawCredentials?.password === "string" ? rawCredentials.password : "",
          rememberMe:
            rawCredentials?.rememberMe === true || rawCredentials?.rememberMe === "true"
              ? true
              : false,
          turnstileToken:
            typeof rawCredentials?.turnstileToken === "string"
              ? rawCredentials.turnstileToken
              : undefined,
        });

        if (!parsed.success) {
          throw new InvalidLoginError("invalid_credentials");
        }

        const { email, password, rememberMe, turnstileToken } = parsed.data;
        const ip = request ? getClientIp(request) : "127.0.0.1";

        const rateLimit = await checkLoginRateLimit(ip, email);
        if (!rateLimit.allowed) {
          throw new InvalidLoginError("rate_limited");
        }

        const priorFailures = await getLoginFailureSignal(ip, email);
        if (priorFailures >= 2) {
          const turnstile = await verifyTurnstileToken(turnstileToken, ip);
          if (!turnstile.success) {
            throw new InvalidLoginError("turnstile_required");
          }
        }

        await connectDB();
        const user = await UserModel.findOne({ email: { $eq: email } }).select("+passwordHash");

        if (!user || !user.passwordHash) {
          await verifyDummyPassword(password);
          const failures = await recordLoginFailureSignal(ip, email);
          throw new InvalidLoginError(failures >= 2 ? "turnstile_required" : "invalid_credentials");
        }

        if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
          await verifyDummyPassword(password);
          throw new InvalidLoginError("account_locked");
        }

        const isValid = await verifyPassword(user.passwordHash, password);
        if (!isValid) {
          const nextFailCount = (user.failedLoginCount ?? 0) + 1;
          user.failedLoginCount = nextFailCount;
          if (nextFailCount >= 5) {
            const lockoutMinutes = nextFailCount >= 8 ? 60 : 15;
            user.lockUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000);
          }
          await user.save();

          const signalCount = await recordLoginFailureSignal(ip, email);
          if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
            throw new InvalidLoginError("account_locked");
          }
          throw new InvalidLoginError(
            signalCount >= 2 ? "turnstile_required" : "invalid_credentials",
          );
        }

        if (!user.emailVerified) {
          throw new InvalidLoginError("email_not_verified");
        }

        if (user.failedLoginCount !== 0 || user.lockUntil) {
          user.failedLoginCount = 0;
          user.lockUntil = null;
          await user.save();
        }
        await clearLoginFailureSignal(ip, email);

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          image: user.image ?? null,
          role: user.role,
          preferredLanguage: user.preferredLanguage,
          tokenVersion: user.tokenVersion,
          rememberMe,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") {
        return true;
      }

      const googleProfile = profile as
        { email?: string; email_verified?: boolean; name?: string; picture?: string } | undefined;
      const email = (googleProfile?.email ?? user.email ?? "").toLowerCase().trim();
      const isGoogleEmailVerified = googleProfile?.email_verified === true;

      if (!email || !isGoogleEmailVerified) {
        return false;
      }

      await connectDB();
      let dbUser = await UserModel.findOne({ email: { $eq: email } });

      if (!dbUser) {
        const displayName = (googleProfile?.name ?? user.name ?? email.split("@")[0] ?? "User")
          .trim()
          .slice(0, 120);

        dbUser = await UserModel.create({
          name: displayName,
          email,
          emailVerified: new Date(),
          image: googleProfile?.picture ?? user.image ?? null,
          role: "user",
          preferredLanguage: "en",
          tokenVersion: 0,
        });
      } else {
        // Security invariant: link Google to an existing account ONLY if its email is already verified
        if (!dbUser.emailVerified) {
          return "/en/login?error=OAuthAccountNotLinked";
        }
        if (!dbUser.image && (googleProfile?.picture ?? user.image)) {
          dbUser.image = googleProfile?.picture ?? user.image ?? null;
          await dbUser.save();
        }
      }

      await AccountModel.findOneAndUpdate(
        {
          provider: { $eq: "google" },
          providerAccountId: { $eq: account.providerAccountId },
        },
        {
          $set: {
            userId: dbUser._id,
            type: account.type,
            provider: account.provider,
            providerAccountId: account.providerAccountId,
            access_token: account.access_token,
            refresh_token: account.refresh_token,
            expires_at: account.expires_at,
            token_type: account.token_type,
            scope: account.scope,
            id_token: account.id_token,
          },
        },
        { upsert: true },
      );

      user.id = dbUser._id.toString();
      user.name = dbUser.name;
      user.email = dbUser.email;
      user.role = dbUser.role;
      user.preferredLanguage = dbUser.preferredLanguage;
      user.tokenVersion = dbUser.tokenVersion;
      user.rememberMe = true;
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.name = user.name;
        token.email = user.email;
        token.role = user.role ?? "user";
        token.preferredLanguage = user.preferredLanguage ?? "en";
        token.tokenVersion = user.tokenVersion ?? 0;
        const rememberMe = Boolean(user.rememberMe);
        token.rememberMe = rememberMe;
        token.sessionExp = Date.now() + (rememberMe ? 30 * 24 * 3600 * 1000 : 24 * 3600 * 1000);
        // Session rotation: mint a unique session identifier per login
        token.jti = crypto.randomUUID();
        return token;
      }

      if (!token.sub || (typeof token.sessionExp === "number" && Date.now() > token.sessionExp)) {
        return null;
      }

      // Verify tokenVersion against MongoDB so password changes immediately invalidate sessions
      try {
        await connectDB();
        const dbUser = await UserModel.findById(token.sub)
          .select("name email role preferredLanguage tokenVersion")
          .maxTimeMS(3000)
          .lean();

        if (!dbUser || dbUser.tokenVersion !== token.tokenVersion) {
          return null;
        }

        token.name = dbUser.name;
        token.email = dbUser.email;
        token.role = dbUser.role;
        token.preferredLanguage = dbUser.preferredLanguage;
      } catch {
        // Reject session if DB verification fails
        return null;
      }

      return token;
    },
    session({ session, token }) {
      if (!token || !token.sub) {
        return { ...session, expires: new Date(0).toISOString() };
      }

      session.user = {
        ...session.user,
        id: token.sub,
        name: typeof token.name === "string" ? token.name : "",
        email: typeof token.email === "string" ? token.email : "",
        role: (token.role as UserRole | undefined) ?? "user",
        preferredLanguage: (token.preferredLanguage as SupportedLanguage | undefined) ?? "en",
      };
      return session;
    },
  },
  events: {
    async signIn({ user, account }) {
      const email = user.email?.trim();
      if (!email) return;
      const lang: SupportedLanguage = user.preferredLanguage === "ml" ? "ml" : "en";
      const provider: "google" | "credentials" =
        account?.provider === "google" ? "google" : "credentials";
      try {
        const baseUrl = getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
        await sendSignInNotificationEmail({
          to: email,
          name: user.name?.trim() || "Customer",
          language: lang,
          provider,
          dashboardUrl: `${baseUrl}/${lang}/dashboard`,
          resetUrl: `${baseUrl}/${lang}/forgot-password`,
        });
      } catch (err) {
        // Never block login if sandbox email limits prevent delivering to third-party addresses
        console.warn("[SIGNIN EMAIL NOTICE]", err instanceof Error ? err.message : "Email skipped");
      }
    },
  },
});
