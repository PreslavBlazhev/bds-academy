import "server-only";

export type UploadKind = "VIDEO" | "DOCUMENT" | "IMAGE" | "PRESENTATION" | "SUBTITLE" | "ARCHIVE";

type Rule = { ext: string[]; mime: string[]; kind: UploadKind; maxBytes: number; magic: (b: Buffer) => boolean };

const MB = 1024 * 1024;
const starts = (b: Buffer, sig: number[], offset = 0) => sig.every((v, i) => b[offset + i] === v);
const isZip = (b: Buffer) => starts(b, [0x50, 0x4b, 0x03, 0x04]);

// Allowlist. SVG и изпълними файлове НЕ се приемат (SVG може да съдържа скриптове).
const RULES: Rule[] = [
  { ext: ["pdf"], mime: ["application/pdf"], kind: "DOCUMENT", maxBytes: 50 * MB, magic: (b) => starts(b, [0x25, 0x50, 0x44, 0x46]) },
  { ext: ["png"], mime: ["image/png"], kind: "IMAGE", maxBytes: 8 * MB, magic: (b) => starts(b, [0x89, 0x50, 0x4e, 0x47]) },
  { ext: ["jpg", "jpeg"], mime: ["image/jpeg"], kind: "IMAGE", maxBytes: 8 * MB, magic: (b) => starts(b, [0xff, 0xd8, 0xff]) },
  { ext: ["webp"], mime: ["image/webp"], kind: "IMAGE", maxBytes: 8 * MB, magic: (b) => starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8) },
  { ext: ["mp4", "m4v"], mime: ["video/mp4"], kind: "VIDEO", maxBytes: 500 * MB, magic: (b) => starts(b, [0x66, 0x74, 0x79, 0x70], 4) },
  { ext: ["webm"], mime: ["video/webm"], kind: "VIDEO", maxBytes: 500 * MB, magic: (b) => starts(b, [0x1a, 0x45, 0xdf, 0xa3]) },
  { ext: ["vtt"], mime: ["text/vtt"], kind: "SUBTITLE", maxBytes: 2 * MB, magic: (b) => b.subarray(0, 10).toString("utf8").replace(/^﻿/, "").startsWith("WEBVTT") },
  { ext: ["pptx"], mime: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"], kind: "PRESENTATION", maxBytes: 80 * MB, magic: isZip },
  { ext: ["docx"], mime: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"], kind: "DOCUMENT", maxBytes: 30 * MB, magic: isZip },
  { ext: ["xlsx"], mime: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"], kind: "DOCUMENT", maxBytes: 30 * MB, magic: isZip },
  { ext: ["zip"], mime: ["application/zip", "application/x-zip-compressed"], kind: "ARCHIVE", maxBytes: 200 * MB, magic: isZip },
  { ext: ["txt"], mime: ["text/plain"], kind: "DOCUMENT", maxBytes: 2 * MB, magic: (b) => !b.subarray(0, 512).includes(0) },
];

export const ALLOWED_EXTENSIONS = RULES.flatMap((r) => r.ext);

export function sanitizeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  return base.normalize("NFC").replace(/[\u0000-\u001f<>:"|?*]/g, "").replace(/\s+/g, " ").trim().slice(0, 120) || "file";
}

export type ValidatedUpload = { ext: string; mime: string; kind: UploadKind };

export function validateUpload(filename: string, declaredMime: string, data: Buffer, onlyKinds?: UploadKind[]): ValidatedUpload {
  const ext = (filename.split(".").pop() ?? "").toLowerCase();
  const rule = RULES.find((r) => r.ext.includes(ext));
  if (!rule) throw new Error(`Файловият тип .${ext} не е позволен.`);
  if (onlyKinds && !onlyKinds.includes(rule.kind)) throw new Error("Този тип файл не е позволен тук.");
  const mime = declaredMime.split(";")[0].trim().toLowerCase();
  if (mime && mime !== "application/octet-stream" && !rule.mime.includes(mime)) throw new Error("Типът на файла не съвпада с разширението.");
  if (data.length === 0) throw new Error("Файлът е празен.");
  if (data.length > rule.maxBytes) throw new Error(`Файлът е твърде голям (макс. ${Math.round(rule.maxBytes / MB)} MB).`);
  if (!rule.magic(data)) throw new Error("Съдържанието на файла не отговаря на типа му.");
  return { ext, mime: rule.mime[0], kind: rule.kind };
}
