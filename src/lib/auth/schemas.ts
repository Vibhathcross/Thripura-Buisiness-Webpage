import { z } from "zod";
import { evaluatePasswordStrength } from "@/lib/auth/password-policy";
import { hasUnsafeControlChars, isValidUnicodeName } from "@/lib/validation/rules";

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(120, "Name must be at most 120 characters")
  .refine((val) => isValidUnicodeName(val), "Name contains unsupported characters");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((val) => !hasUnsafeControlChars(val, { allowNewlines: false }), {
    message: "Please enter a valid email address",
  })
  .email("Please enter a valid email address")
  .max(254, "Email address is too long");

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .refine(
    (val) => evaluatePasswordStrength(val).isAcceptable,
    "Password is too weak or too common",
  );

export const registerSchema = z
  .object({
    name: fullNameSchema,
    email: emailSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string(),
    preferredLanguage: z.enum(["en", "ml"]).default("en"),
    turnstileToken: z.string().optional(),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginCredentialsSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, "Password is required").max(128),
    rememberMe: z
      .union([z.boolean(), z.enum(["true", "false"])])
      .optional()
      .transform((val) => val === true || val === "true"),
    turnstileToken: z.string().optional(),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: emailSchema,
    locale: z.enum(["en", "ml"]).default("en"),
    turnstileToken: z.string().optional(),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(20, "Invalid reset token").max(256),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
