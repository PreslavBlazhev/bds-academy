import "server-only";
import { db } from "@/lib/db";
import { accessStateOf } from "@/services/access";

/** Курсовете на курсиста с прогрес и статус на достъпа. */
export async function myCourses(userId: string) {
  const accesses = await db.courseAccess.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: {
      course: {
        select: {
          id: true, slug: true, title: true, imageKey: true, isDemo: true, certificateEnabled: true,
          sections: { where: { isHidden: false }, select: { lessons: { where: { isHidden: false }, select: { id: true, slug: true, title: true } } } },
        },
      },
    },
  });
  const progress = await db.courseProgress.findMany({ where: { userId, courseId: { in: accesses.map((a) => a.courseId) } } });
  return accesses.map((a) => {
    const p = progress.find((x) => x.courseId === a.courseId);
    const lessons = a.course.sections.flatMap((s) => s.lessons);
    const last = lessons.find((l) => l.id === p?.lastLessonId);
    return {
      accessId: a.id,
      course: a.course,
      state: accessStateOf(a),
      expiresAt: a.expiresAt,
      percent: p?.percent ?? 0,
      completedAt: p?.completedAt ?? null,
      lastActivityAt: p?.lastActivityAt ?? a.createdAt,
      lastLesson: last ?? null,
      lessonCount: lessons.length,
    };
  });
}
export type MyCourse = Awaited<ReturnType<typeof myCourses>>[number];
