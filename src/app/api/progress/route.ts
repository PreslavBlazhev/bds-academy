import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { canViewCourseContent } from "@/services/access";
import { saveLessonProgress } from "@/services/learning";
import { rateLimit } from "@/lib/security/rate-limit";

const schema = z.object({
  lessonId: z.string().min(5).max(40),
  positionSeconds: z.number().finite().min(0).max(86400),
  watchedDelta: z.number().finite().min(0).max(600).optional(),
});

/** Периодично записване на прогреса от видео плейъра (sendBeacon/fetch). */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const rl = await rateLimit("progress", user.id, 120, 60);
  if (!rl.ok) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  let body: unknown;
  try {
    body = JSON.parse((await req.text()).slice(0, 2000));
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const lesson = await db.lesson.findUnique({ where: { id: parsed.data.lessonId }, select: { section: { select: { courseId: true } } } });
  if (!lesson) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Прогрес се записва само при реален достъп (не за безплатен преглед без покупка)
  const access = await db.courseAccess.findUnique({ where: { userId_courseId: { userId: user.id, courseId: lesson.section.courseId } } });
  if (!access || !(await canViewCourseContent(user, lesson.section.courseId))) return NextResponse.json({ saved: false });
  const progress = await saveLessonProgress(user.id, parsed.data.lessonId, parsed.data);
  return NextResponse.json({ saved: true, coursePercent: progress.percent });
}
