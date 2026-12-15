import type { AppLocale } from "@/i18n/routing";

export const ENGLISH_GREETINGS: readonly string[] = [
  "Welcome back",
  "Good to see you",
  "Hello",
  "Warm greetings",
  "Great to have you here",
  "Welcome",
  "Nice to see you again",
  "Happy printing",
  "Glad you're here",
  "Ready to bring your prints to life",
  "Wishing you a productive day",
  "Greetings from Thripura Offsets",
  "Hope your day is going great",
  "Delighted to welcome you",
  "Always a pleasure seeing you",
  "Let's create something crisp today",
] as const;

export const MALAYALAM_GREETINGS: readonly string[] = [
  "നമസ്കാരം",
  "സ്വാഗതം",
  "സുഖമാണോ",
  "വീണ്ടും കണ്ടതിൽ സന്തോഷം",
  "നല്ലൊരു ദിവസം നേരുന്നു",
  "ഹൃദ്യമായ സ്വാഗതം",
  "ത്രിപുര ഓഫ്‌സെറ്റ്സിലേക്ക് സ്വാഗതം",
  "സന്തോഷത്തോടെ സ്വാഗതം",
  "ഇന്നത്തെ ദിനം മനോഹരമാകട്ടെ",
  "പ്രിന്റിംഗ് ലോകത്തേക്ക് സ്വാഗതം",
  "എല്ലാവർക്കും നമസ്കാരം",
  "വീണ്ടും സ്വാഗതം",
  "നിങ്ങളുടെ സന്ദർശനത്തിൽ സന്തോഷം",
  "മികച്ച പ്രിന്റിംഗിനായി സ്വാഗതം",
  "നമസ്കാരം സുഹൃത്തേ",
  "ശുഭദിനം നേരുന്നു",
] as const;

/**
 * Picks a greeting at random from a pool of 16+ natural greetings per language
 * and formats "<random greeting>, <Name>!".
 */
export function pickRandomGreeting(
  locale: AppLocale,
  name: string,
  randomFn: () => number = Math.random,
): string {
  const pool = locale === "ml" ? MALAYALAM_GREETINGS : ENGLISH_GREETINGS;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(randomFn() * pool.length)));
  const greeting = pool[idx] ?? pool[0] ?? "Welcome";
  const cleanName = name.trim() || (locale === "ml" ? "സുഹൃത്തേ" : "Friend");
  return `${greeting}, ${cleanName}!`;
}
