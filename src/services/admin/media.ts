import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { newKey, storage, type StorageArea } from "@/lib/storage";
import { sanitizeFilename, validateUpload, type UploadKind } from "@/lib/storage/upload";

const AREA: Record<UploadKind, StorageArea> = { VIDEO: "videos", DOCUMENT: "materials", PRESENTATION: "materials", ARCHIVE: "materials", SUBTITLE: "subtitles", IMAGE: "images" };

/** Валидира (разширение + MIME + magic bytes + размер) и записва файл. Изображенията са публични, останалото — частно. */
export async function storeUpload(file: File, opts: { ownerId: string; courseId?: string | null; only?: UploadKind[]; isDemo?: boolean }) {
  const data = Buffer.from(await file.arrayBuffer());
  const v = validateUpload(file.name, file.type, data, opts.only);
  const area = AREA[v.kind];
  const key = newKey(area, v.ext);
  await storage.put(key, data);
  return db.mediaAsset.create({
    data: {
      storageKey: key,
      filename: sanitizeFilename(file.name),
      mimeType: v.mime,
      sizeBytes: data.length,
      visibility: v.kind === "IMAGE" ? "PUBLIC" : "PRIVATE",
      kind: v.kind,
      checksum: createHash("sha256").update(data).digest("hex"),
      ownerId: opts.ownerId,
      courseId: opts.courseId ?? null,
      isDemo: opts.isDemo ?? false,
    },
  });
}
