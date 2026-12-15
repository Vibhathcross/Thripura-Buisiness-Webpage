import { hash, verify } from "@node-rs/argon2";

export {
  isCommonPassword,
  evaluatePasswordStrength,
  type PasswordStrengthResult,
} from "./password-policy";

const ARGON2_OPTIONS = {
  algorithm: 2 as const, // Argon2id
  memoryCost: 19456, // 19 MiB (OWASP minimum recommended for Argon2id)
  timeCost: 2,
  parallelism: 1,
};

// Pre-computed dummy Argon2id hash used when an email is not found during login
// to keep verification timing constant.
let dummyHashPromise: Promise<string> | null = null;

function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hash("Thripura!Dummy#TimingEqualizer2026", ARGON2_OPTIONS);
  }
  return dummyHashPromise;
}

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(storedHash: string, candidate: string): Promise<boolean> {
  try {
    return await verify(storedHash, candidate);
  } catch {
    return false;
  }
}

export async function verifyDummyPassword(candidate: string): Promise<void> {
  try {
    const dummy = await getDummyHash();
    await verify(dummy, candidate);
  } catch {
    // Intentionally ignored
  }
}
