"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/auth/current";
import { storage } from "@/lib/storage";
import { audit } from "@/services/audit";

export async function deleteMediaAction(fd: FormData) {
  const user = await assertPermission("media.manage");
  const id = z.string().min(5).max(40).parse(fd.get("id"));
  const asset = await db.mediaAsset.findUniqueOrThrow({ where: { id }, include: { _count: { select: { lessonResources: true } } } });
  const usedAsVideo = await db.lesson.count({ where: { videoProvider: "LOCAL", videoRef: id } });
  if (asset._count.lessonResources + usedAsVideo > 0) redirect(`/admin/media?error=${encodeURIComponent("Файлът се използва в урок. Премахнете го от урока първо.")}`);
  await db.mediaAsset.delete({ where: { id } });
  await storage.remove(asset.storageKey).catch(() => undefined);
  await audit({ actorId: user.id, action: "media.delete", entityType: "MediaAsset", entityId: id, summary: asset.filename });
  revalidatePath("/admin/media");
}

export async function altTextAction(fd: FormData) {
  await assertPermission("media.manage");
  const id = z.string().min(5).max(40).parse(fd.get("id"));
  await db.mediaAsset.update({ where: { id }, data: { altText: String(fd.get("altText") ?? "").slice(0, 200) || null } });
  revalidatePath("/admin/media");
}
