import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { env } from "@/lib/env";

/**
 * Абстракция за файлово хранилище. Локалната реализация пише в STORAGE_DIR.
 * Ключовете са относителни (напр. private/videos/uuid.mp4) — в базата никога не се пазят абсолютни пътища.
 * За S3 / Cloudflare R2 се добавя нов адаптер със същия интерфейс (виж docs/FILE_STORAGE.md).
 */
export interface StorageAdapter {
  put(key: string, data: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  stream(key: string, range?: { start: number; end: number }): NodeJS.ReadableStream;
  size(key: string): Promise<number | null>;
  remove(key: string): Promise<void>;
}

export const STORAGE_AREAS = {
  videos: "private/videos",
  materials: "private/materials",
  documents: "private/documents",
  certificates: "private/certificates",
  subtitles: "private/subtitles",
  images: "public/images",
  thumbnails: "public/thumbnails",
  avatars: "public/avatars",
  brand: "public/brand",
} as const;
export type StorageArea = keyof typeof STORAGE_AREAS;

const KEY_PATTERN = /^(private|public)\/[a-z]+\/[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;

export function isValidKey(key: string) {
  return KEY_PATTERN.test(key) && !key.includes("..");
}

export function storageRoot() {
  return path.resolve(process.cwd(), env().STORAGE_DIR);
}

/** Резолвира ключ до път и гарантира, че остава в storage директорията (path traversal защита). */
export function resolveKey(key: string): string {
  if (!isValidKey(key)) throw new Error("Невалиден ключ за файл.");
  const root = storageRoot();
  const full = path.resolve(root, key);
  if (!full.startsWith(root + path.sep)) throw new Error("Невалиден път.");
  return full;
}

export function newKey(area: StorageArea, ext: string) {
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 8);
  return `${STORAGE_AREAS[area]}/${randomUUID()}${safeExt ? `.${safeExt}` : ""}`;
}

class LocalStorage implements StorageAdapter {
  async put(key: string, data: Buffer) {
    const full = resolveKey(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, data, { flag: "wx" });
  }
  async read(key: string) {
    return readFile(resolveKey(key));
  }
  stream(key: string, range?: { start: number; end: number }) {
    return createReadStream(resolveKey(key), range);
  }
  async size(key: string) {
    try {
      return (await stat(resolveKey(key))).size;
    } catch {
      return null;
    }
  }
  async remove(key: string) {
    await rm(resolveKey(key), { force: true });
  }
}

export const storage: StorageAdapter = new LocalStorage();

export async function ensureStorageDirs() {
  const root = storageRoot();
  for (const dir of [...Object.values(STORAGE_AREAS), "mail"]) {
    await mkdir(path.join(root, dir), { recursive: true });
  }
}

export { createWriteStream };
