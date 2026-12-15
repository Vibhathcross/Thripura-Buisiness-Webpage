// Curated blocklist of commonly breached/weak passwords (lowercase)
const COMMON_PASSWORDS = new Set([
  "123456",
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "password123",
  "qwerty",
  "qwerty123",
  "admin123",
  "letmein",
  "welcome",
  "welcome123",
  "iloveyou",
  "abc12345",
  "monkey123",
  "dragon123",
  "football",
  "baseball",
  "sunshine",
  "princess",
  "passw0rd",
  "p@ssword",
  "p@ssw0rd",
  "changeme",
  "11111111",
  "00000000",
  "thripura",
  "thripura123",
  "india123",
  "kerala123",
]);

export function isCommonPassword(password: string): boolean {
  const normalized = password.trim().toLowerCase();
  if (COMMON_PASSWORDS.has(normalized)) {
    return true;
  }
  if (/^(.)\1+$/.test(normalized)) {
    return true;
  }
  return false;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  checks: {
    minLength: boolean;
    hasLower: boolean;
    hasUpper: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
    notCommon: boolean;
  };
  isAcceptable: boolean;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    hasLower: /[a-z]/.test(password),
    hasUpper: /[A-Z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
    notCommon: password.length > 0 && !isCommonPassword(password),
  };

  let points = 0;
  if (checks.minLength) points += 1;
  if (checks.hasLower && checks.hasUpper) points += 1;
  if (checks.hasNumber) points += 1;
  if (checks.hasSymbol) points += 1;
  if (password.length >= 12 && checks.notCommon) points = Math.min(4, points + 1);

  if (!checks.notCommon || !checks.minLength) {
    points = Math.min(points, 1);
  }

  const score = Math.max(0, Math.min(4, points)) as 0 | 1 | 2 | 3 | 4;
  const isAcceptable =
    checks.minLength && checks.hasLower && checks.hasUpper && checks.hasNumber && checks.notCommon;

  return { score, checks, isAcceptable };
}
