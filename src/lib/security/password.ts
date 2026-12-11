import "server-only";
import { hash, verify } from "@node-rs/argon2";

// Argon2id (algorithm: 2). Параметри по OWASP Password Storage Cheat Sheet:
// m=19 MiB, t=2, p=1 е минимумът; използваме по-високи стойности.
const OPTIONS = {
  algorithm: 2 as const,
  memoryCost: 19456,
  timeCost: 3,
  parallelism: 1,
  outputLen: 32,
};

export async function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(hashValue: string, password: string): Promise<boolean> {
  try {
    return await verify(hashValue, password);
  } catch {
    return false;
  }
}

// Фиктивен хеш за изравняване на времето при несъществуващ потребител (anti-enumeration).
let dummyHash: Promise<string> | null = null;
export async function burnPasswordCheck(password: string) {
  dummyHash ??= hashPassword("bds-dummy-password-for-timing");
  await verifyPassword(await dummyHash, password);
}
