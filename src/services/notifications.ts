import "server-only";
import { db } from "@/lib/db";

export async function notify(userId: string, n: { type: string; title: string; body?: string; linkUrl?: string }) {
  await db.notification.create({ data: { userId, type: n.type, title: n.title, body: n.body, linkUrl: n.linkUrl } });
}

export async function unreadCount(userId: string) {
  return db.notification.count({ where: { userId, readAt: null } });
}
