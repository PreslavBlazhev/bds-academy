import "server-only";
import { db } from "@/lib/db";

export async function audit(params: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary?: string;
  data?: Record<string, unknown>;
}) {
  await db.auditLog.create({
    data: {
      actorId: params.actorId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      summary: params.summary?.slice(0, 500),
      data: params.data ? JSON.stringify(params.data).slice(0, 4000) : null,
    },
  });
}

export async function securityEvent(params: { userId?: string | null; type: string; emailHash?: string; ipHash?: string; detail?: string }) {
  await db.securityEvent.create({
    data: {
      userId: params.userId ?? null,
      type: params.type,
      emailHash: params.emailHash,
      ipHash: params.ipHash,
      detail: params.detail?.slice(0, 500),
    },
  });
}
