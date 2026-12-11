import "server-only";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/security/crypto";

/**
 * Прост fixed-window rate limiter в базата (работи между рестарти и процеси на една машина).
 * При няколко инстанции — замени с Redis (виж docs/DEPLOYMENT.md).
 */
export async function rateLimit(bucket: string, identifier: string, limit: number, windowSeconds: number) {
  const key = `${bucket}:${sha256(identifier)}`;
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowSeconds * 1000);
  const result = await db.$transaction(async (tx) => {
    const row = await tx.rateLimit.findUnique({ where: { key } });
    if (!row || row.resetAt < now) {
      await tx.rateLimit.upsert({ where: { key }, create: { key, count: 1, resetAt }, update: { count: 1, resetAt } });
      return { count: 1, resetAt };
    }
    const updated = await tx.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
    return { count: updated.count, resetAt: updated.resetAt };
  });
  return {
    ok: result.count <= limit,
    remaining: Math.max(0, limit - result.count),
    retryAfterSeconds: Math.max(0, Math.ceil((result.resetAt.getTime() - now.getTime()) / 1000)),
  };
}

export async function resetRateLimit(bucket: string, identifier: string) {
  await db.rateLimit.deleteMany({ where: { key: `${bucket}:${sha256(identifier)}` } });
}
