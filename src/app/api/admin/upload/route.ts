import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { storeUpload } from "@/services/admin/media";
import { rateLimit } from "@/lib/security/rate-limit";
import { audit } from "@/services/audit";
import type { UploadKind } from "@/lib/storage/upload";

export const runtime = "nodejs";

/** Качване на файлове от администрацията. Пропуска proxy (без буфериране), затова проверява Origin и правата тук. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: "Невалиден произход на заявката." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Моля, влезте отново." }, { status: 401 });
  if (!can(user.role, "media.manage")) return NextResponse.json({ error: "Нямате права за качване." }, { status: 403 });
  const rl = await rateLimit("upload", user.id, 60, 3600);
  if (!rl.ok) return NextResponse.json({ error: "Твърде много качвания. Опитайте по-късно." }, { status: 429 });
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > 520 * 1024 * 1024) return NextResponse.json({ error: "Файлът е твърде голям." }, { status: 413 });
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Невалидна заявка." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Няма избран файл." }, { status: 400 });
  const only = String(form.get("only") ?? "").split(",").filter(Boolean) as UploadKind[];
  const courseId = String(form.get("courseId") ?? "") || null;
  try {
    const asset = await storeUpload(file, { ownerId: user.id, courseId, only: only.length ? only : undefined });
    await audit({ actorId: user.id, action: "media.upload", entityType: "MediaAsset", entityId: asset.id, summary: asset.filename });
    return NextResponse.json({ id: asset.id, filename: asset.filename, kind: asset.kind, storageKey: asset.storageKey, visibility: asset.visibility, sizeBytes: asset.sizeBytes });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Файлът не беше качен." }, { status: 400 });
  }
}
