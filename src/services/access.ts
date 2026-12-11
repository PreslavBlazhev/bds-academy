import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { computeAccessExpiry } from "@/lib/pricing";
import { can, type AppRole } from "@/lib/permissions";

export type AccessState = "NONE" | "ACTIVE" | "EXPIRED" | "REVOKED";

export function accessStateOf(a: { status: string; expiresAt: Date | null; startsAt: Date } | null, now = new Date()): AccessState {
  if (!a) return "NONE";
  if (a.status === "REVOKED") return "REVOKED";
  if (a.startsAt > now) return "NONE";
  if (a.expiresAt && a.expiresAt <= now) return "EXPIRED";
  return "ACTIVE";
}

export async function getAccess(userId: string, courseId: string) {
  return db.courseAccess.findUnique({ where: { userId_courseId: { userId, courseId } } });
}

export async function getAccessState(userId: string | null | undefined, courseId: string): Promise<AccessState> {
  if (!userId) return "NONE";
  return accessStateOf(await getAccess(userId, courseId));
}

/** Може ли потребителят да вижда цялото съдържание на курса (курсист с достъп или персонал с права). */
export async function canViewCourseContent(user: { id: string; role: AppRole } | null, courseId: string): Promise<boolean> {
  if (!user) return false;
  if (can(user.role, "courses.manage_all")) return true;
  if (can(user.role, "courses.manage_assigned")) {
    const assigned = await db.courseInstructor.findFirst({ where: { courseId, userId: user.id } });
    if (assigned) return true;
  }
  return (await getAccessState(user.id, courseId)) === "ACTIVE";
}

type Tx = Prisma.TransactionClient;

/**
 * Предоставя или подновява достъп (в рамките на транзакция). Ако има активен достъп с по-късен срок,
 * срокът не се съкращава. Пише история в CourseAccessEvent.
 */
export async function grantAccessTx(
  tx: Tx,
  params: {
    userId: string;
    courseId: string;
    source: "PURCHASE" | "FREE_ENROLLMENT" | "MANUAL" | "BUNDLE";
    accessSnapshot: { accessType: string; accessDays: number | null; accessEndsAt: Date | null };
    orderId?: string | null;
    actorId?: string | null;
    reason?: string | null;
    expiresAtOverride?: Date | null | undefined;
  },
) {
  const now = new Date();
  const newExpiry = params.expiresAtOverride !== undefined ? params.expiresAtOverride : computeAccessExpiry(params.accessSnapshot, now);
  const existing = await tx.courseAccess.findUnique({ where: { userId_courseId: { userId: params.userId, courseId: params.courseId } } });

  if (!existing) {
    const created = await tx.courseAccess.create({
      data: {
        userId: params.userId,
        courseId: params.courseId,
        source: params.source,
        expiresAt: newExpiry,
        orderId: params.orderId ?? null,
        grantedById: params.actorId ?? null,
        reason: params.reason ?? null,
      },
    });
    await tx.courseAccessEvent.create({
      data: { accessId: created.id, action: "GRANTED", reason: params.reason ?? sourceReason(params.source), newExpiresAt: newExpiry, actorId: params.actorId ?? null },
    });
    return created;
  }

  const state = accessStateOf(existing, now);
  let expiresAt = newExpiry;
  if (state === "ACTIVE") {
    // Не съкращаваме по-дълъг съществуващ достъп.
    if (existing.expiresAt === null) expiresAt = null;
    else if (newExpiry && existing.expiresAt > newExpiry) expiresAt = existing.expiresAt;
  }
  const updated = await tx.courseAccess.update({
    where: { id: existing.id },
    data: {
      status: "ACTIVE",
      source: params.source,
      expiresAt,
      orderId: params.orderId ?? existing.orderId,
      grantedById: params.actorId ?? existing.grantedById,
      reason: params.reason ?? existing.reason,
      revokedAt: null,
      revokeReason: null,
      startsAt: state === "ACTIVE" ? existing.startsAt : now,
    },
  });
  await tx.courseAccessEvent.create({
    data: {
      accessId: existing.id,
      action: state === "REVOKED" ? "RESTORED" : "RENEWED",
      reason: params.reason ?? sourceReason(params.source),
      oldExpiresAt: existing.expiresAt,
      newExpiresAt: expiresAt,
      actorId: params.actorId ?? null,
    },
  });
  return updated;
}

function sourceReason(source: string) {
  return { PURCHASE: "Покупка", FREE_ENROLLMENT: "Безплатно записване", MANUAL: "Ръчно предоставяне", BUNDLE: "Покупка на пакет" }[source] ?? source;
}

export async function revokeAccess(accessId: string, actorId: string | null, reason: string) {
  return db.$transaction(async (tx) => {
    const a = await tx.courseAccess.update({ where: { id: accessId }, data: { status: "REVOKED", revokedAt: new Date(), revokeReason: reason } });
    await tx.courseAccessEvent.create({ data: { accessId, action: "REVOKED", reason, oldExpiresAt: a.expiresAt, actorId } });
    return a;
  });
}

export async function extendAccess(accessId: string, actorId: string | null, newExpiresAt: Date | null, reason: string) {
  return db.$transaction(async (tx) => {
    const old = await tx.courseAccess.findUniqueOrThrow({ where: { id: accessId } });
    const a = await tx.courseAccess.update({
      where: { id: accessId },
      data: { expiresAt: newExpiresAt, status: "ACTIVE", revokedAt: null, revokeReason: null },
    });
    await tx.courseAccessEvent.create({
      data: { accessId, action: old.status === "REVOKED" ? "RESTORED" : "EXTENDED", reason, oldExpiresAt: old.expiresAt, newExpiresAt, actorId },
    });
    return a;
  });
}
