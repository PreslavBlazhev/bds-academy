"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/current";
import { createDbBackup } from "@/services/admin/backup";
import { audit } from "@/services/audit";
import path from "node:path";

export async function backupNowAction() {
  const user = await assertPermission("backups.manage");
  const file = await createDbBackup("admin");
  await audit({ actorId: user.id, action: "backup.create", entityType: "System", summary: path.basename(file) });
  revalidatePath("/admin/system");
}
