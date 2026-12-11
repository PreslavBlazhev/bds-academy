import "server-only";
import { db } from "@/lib/db";
import type { CourseOutline } from "@/services/learning";
import type { OutlineSection } from "@/components/learn/learn-shell";

/** Подготвя страничното меню: кои уроци са завършени и кои заключени за този зрител. */
export async function outlineForViewer(outline: CourseOutline, userId: string | null, fullAccess: boolean) {
  const ids = outline.sections.flatMap((s) => s.lessons.map((l) => l.id));
  const [progress, course] = await Promise.all([
    userId ? db.lessonProgress.findMany({ where: { userId, lessonId: { in: ids } }, select: { lessonId: true, completedAt: true, positionSeconds: true } }) : [],
    userId ? db.courseProgress.findUnique({ where: { userId_courseId: { userId, courseId: outline.id } } }) : null,
  ]);
  const done = new Set(progress.filter((p) => p.completedAt).map((p) => p.lessonId));
  const sections: OutlineSection[] = outline.sections.map((s) => ({
    id: s.id,
    title: s.title,
    lessons: s.lessons.map((l) => ({ ...l, completed: done.has(l.id), locked: !fullAccess && !l.isPreview })),
  }));
  return { sections, percent: fullAccess && userId ? (course?.percent ?? 0) : null, progress, courseProgress: course };
}
