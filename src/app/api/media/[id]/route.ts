import { NextResponse, type NextRequest } from "next/server";
import { Readable } from "node:stream";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { canViewCourseContent } from "@/services/access";
import { storage } from "@/lib/storage";
import { can } from "@/lib/permissions";

export const runtime = "nodejs";

/**
 * Защитено поточно предаване на частни файлове (видео, PDF, субтитри).
 * Проверява достъпа при ВСЯКА заявка; поддържа HTTP Range за превъртане на видео.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return new NextResponse("Not found", { status: 404 });
  const media = await db.mediaAsset.findUnique({
    where: { id },
    include: { lessonResources: { select: { lesson: { select: { isPreview: true, section: { select: { courseId: true } } } } } } },
  });
  if (!media) return new NextResponse("Not found", { status: 404 });
  const user = await getCurrentUser();

  let allowed = media.visibility === "PUBLIC";
  if (!allowed && user && (can(user.role, "media.manage") || can(user.role, "courses.manage_all"))) allowed = true;
  if (!allowed) {
    // Видео/субтитри на урок: намираме уроците, които ги използват
    const lessons = await db.lesson.findMany({
      where: { OR: [{ videoRef: media.id, videoProvider: "LOCAL" }, { subtitlesKey: media.id }] },
      select: { isPreview: true, section: { select: { courseId: true } } },
    });
    const all = [...lessons, ...media.lessonResources.map((r) => r.lesson)];
    for (const l of all) {
      if (l.isPreview && media.kind !== "DOCUMENT") { allowed = true; break; }
      if (user && (await canViewCourseContent(user, l.section.courseId))) { allowed = true; break; }
    }
  }
  // Свободни ресурси (Админ → Ресурси): файлът е достъпен, само докато ресурсът е публикуван
  if (!allowed && (await db.resource.count({ where: { mediaId: media.id, status: "PUBLISHED" } })) > 0) allowed = true;
  if (!allowed) return new NextResponse(user ? "Forbidden" : "Unauthorized", { status: user ? 403 : 401 });

  const size = await storage.size(media.storageKey).catch(() => null);
  if (size == null) return new NextResponse("Not found", { status: 404 });
  const headers = new Headers({
    "Content-Type": media.mimeType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${req.nextUrl.searchParams.get("download") === "1" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(media.filename)}`,
  });
  const range = req.headers.get("range");
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!m) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    let start = m[1] ? parseInt(m[1], 10) : NaN;
    let end = m[2] ? parseInt(m[2], 10) : size - 1;
    if (isNaN(start)) { start = Math.max(0, size - end); end = size - 1; }
    end = Math.min(end, size - 1, start + 4 * 1024 * 1024 - 1); // до 4 MB на парче
    if (start > end || start >= size) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));
    const stream = storage.stream(media.storageKey, { start, end });
    return new NextResponse(Readable.toWeb(stream as Readable) as ReadableStream, { status: 206, headers });
  }
  headers.set("Content-Length", String(size));
  return new NextResponse(Readable.toWeb(storage.stream(media.storageKey) as Readable) as ReadableStream, { status: 200, headers });
}
