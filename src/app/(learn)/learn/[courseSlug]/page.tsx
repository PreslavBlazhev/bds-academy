import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { canViewCourseContent } from "@/services/access";
import { flattenLessons, getCourseOutline } from "@/services/learning";

/** Входна точка: отваря последния урок или първия незавършен. */
export default async function LearnIndex({ params }: { params: Promise<{ courseSlug: string }> }) {
  const { courseSlug } = await params;
  const user = await requireUser(`/learn/${courseSlug}`);
  const outline = await getCourseOutline(courseSlug);
  if (!outline) notFound();
  if (!(await canViewCourseContent(user, outline.id))) redirect(`/courses/${courseSlug}`);
  const lessons = flattenLessons(outline);
  if (lessons.length === 0) redirect(`/courses/${courseSlug}`);
  const [cp, done] = await Promise.all([
    db.courseProgress.findUnique({ where: { userId_courseId: { userId: user.id, courseId: outline.id } } }),
    db.lessonProgress.findMany({ where: { userId: user.id, lessonId: { in: lessons.map((l) => l.id) }, completedAt: { not: null } }, select: { lessonId: true } }),
  ]);
  const last = lessons.find((l) => l.id === cp?.lastLessonId);
  const doneSet = new Set(done.map((d) => d.lessonId));
  const target = last && !doneSet.has(last.id) ? last : lessons.find((l) => !doneSet.has(l.id)) ?? last ?? lessons[0];
  redirect(`/learn/${courseSlug}/${target.slug}`);
}
