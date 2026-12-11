import "server-only";
import { db } from "@/lib/db";
import { clampPercent } from "@/lib/pricing";
import { canViewCourseContent, getAccess, accessStateOf } from "@/services/access";
import { trackEvent } from "@/services/analytics";
import { notify } from "@/services/notifications";
import { sendTemplateEmail, appUrl } from "@/lib/email";
import type { AppRole } from "@/lib/permissions";

/** Структура на курса за учебната среда (без съдържание на уроците). */
export async function getCourseOutline(courseSlug: string) {
  return db.course.findUnique({
    where: { slug: courseSlug },
    select: {
      id: true, slug: true, title: true, status: true, isDemo: true, certificateEnabled: true, certMinProgress: true,
      certMinScore: true, certRequireQuizzes: true, allowRepurchase: true, isFree: true,
      sections: {
        where: { isHidden: false },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true, title: true,
          lessons: {
            where: { isHidden: false },
            orderBy: { sortOrder: "asc" },
            select: { id: true, slug: true, title: true, durationSeconds: true, isPreview: true, type: true },
          },
        },
      },
      quizzes: { where: { isPublished: true }, select: { id: true, title: true, lessonId: true, isRequired: true, passingScore: true } },
    },
  });
}

export type CourseOutline = NonNullable<Awaited<ReturnType<typeof getCourseOutline>>>;

export function flattenLessons(outline: CourseOutline) {
  return outline.sections.flatMap((s) => s.lessons.map((l) => ({ ...l, sectionId: s.id, sectionTitle: s.title })));
}

/** Пълно съдържание на урок — САМО след проверка на достъпа. */
export async function getLessonForViewer(user: { id: string; role: AppRole } | null, courseSlug: string, lessonSlug: string) {
  const outline = await getCourseOutline(courseSlug);
  if (!outline) return { status: "not_found" as const };
  const lessons = flattenLessons(outline);
  const meta = lessons.find((l) => l.slug === lessonSlug);
  if (!meta) return { status: "not_found" as const };

  const studentAccess = user ? accessStateOf(await getAccess(user.id, outline.id)) : "NONE";
  const fullAccess = user ? await canViewCourseContent(user, outline.id) : false;
  const isStaffViewer = fullAccess && studentAccess !== "ACTIVE";
  if (outline.status !== "PUBLISHED") {
    // Чернова: само персонал. Скрит/архивиран: персонал и курсисти със съществуващ активен достъп.
    const allowed = isStaffViewer || (outline.status !== "DRAFT" && studentAccess === "ACTIVE");
    if (!allowed) return { status: "not_found" as const };
  }
  if (!fullAccess && !meta.isPreview) {
    return { status: "locked" as const, outline, accessState: studentAccess };
  }

  const lesson = await db.lesson.findUniqueOrThrow({
    where: { id: meta.id },
    include: {
      resources: { orderBy: { sortOrder: "asc" }, include: { media: { select: { id: true, filename: true, mimeType: true, sizeBytes: true, kind: true } } } },
      assignments: true,
    },
  });
  return { status: "ok" as const, outline, lesson, fullAccess, isStaffViewer, lessons };
}

/** Записва прогрес (идемпотентно, upsert по userId+lessonId). Стойностите се ограничават. */
export async function saveLessonProgress(userId: string, lessonId: string, input: { positionSeconds: number; watchedDelta?: number; completed?: boolean }) {
  const lesson = await db.lesson.findUnique({ where: { id: lessonId }, include: { section: { select: { courseId: true } } } });
  if (!lesson) throw new Error("Урокът не е намерен.");
  const courseId = lesson.section.courseId;
  const duration = Math.max(0, lesson.durationSeconds);
  const position = Math.max(0, Math.min(Math.floor(input.positionSeconds || 0), duration || 24 * 3600));
  const delta = Math.max(0, Math.min(Math.floor(input.watchedDelta ?? 0), 120)); // максимум 2 мин за един интервал

  const prev = await db.lessonProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } });
  const watched = Math.min((prev?.watchedSeconds ?? 0) + delta, duration > 0 ? duration : Number.MAX_SAFE_INTEGER);
  const autoPercent = duration > 0 ? clampPercent((watched / duration) * 100) : 0;
  const completed = !!prev?.completedAt || !!input.completed || (duration > 0 && autoPercent >= 90);
  const percent = completed ? 100 : Math.max(prev?.percent ?? 0, autoPercent);

  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId, positionSeconds: position, watchedSeconds: watched, percent, completedAt: completed ? new Date() : null },
    update: {
      positionSeconds: position,
      watchedSeconds: watched,
      percent,
      lastViewedAt: new Date(),
      ...(completed && !prev?.completedAt ? { completedAt: new Date() } : {}),
    },
  });
  return recomputeCourseProgress(userId, courseId, lessonId);
}

export async function setLessonCompletion(userId: string, lessonId: string, completed: boolean) {
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, include: { section: { select: { courseId: true } } } });
  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId, percent: completed ? 100 : 0, completedAt: completed ? new Date() : null },
    update: { percent: completed ? 100 : 0, completedAt: completed ? new Date() : null, lastViewedAt: new Date() },
  });
  return recomputeCourseProgress(userId, lesson.section.courseId, lessonId);
}

export async function recomputeCourseProgress(userId: string, courseId: string, lastLessonId?: string) {
  const lessons = await db.lesson.findMany({ where: { section: { courseId, isHidden: false }, isHidden: false }, select: { id: true } });
  const ids = lessons.map((l) => l.id);
  const completedCount = ids.length
    ? await db.lessonProgress.count({ where: { userId, lessonId: { in: ids }, completedAt: { not: null } } })
    : 0;
  const percent = ids.length ? clampPercent((completedCount / ids.length) * 100) : 0;
  const prev = await db.courseProgress.findUnique({ where: { userId_courseId: { userId, courseId } } });
  const justCompleted = percent === 100 && !prev?.completedAt;
  const progress = await db.courseProgress.upsert({
    where: { userId_courseId: { userId, courseId } },
    create: { userId, courseId, percent, lastLessonId, completedAt: percent === 100 ? new Date() : null },
    update: {
      percent,
      lastActivityAt: new Date(),
      ...(lastLessonId ? { lastLessonId } : {}),
      ...(justCompleted ? { completedAt: new Date() } : {}),
      ...(percent < 100 && prev?.completedAt ? { completedAt: null } : {}),
    },
  });
  if (!prev) await trackEvent({ type: "COURSE_STARTED", courseId });
  if (justCompleted) {
    await trackEvent({ type: "COURSE_COMPLETED", courseId });
    const [user, course] = await Promise.all([db.user.findUnique({ where: { id: userId } }), db.course.findUnique({ where: { id: courseId } })]);
    if (user && course) {
      await notify(userId, { type: "COURSE_COMPLETED", title: `Завършихте „${course.title}“`, linkUrl: `/learn/${course.slug}/results` });
      await sendTemplateEmail({
        to: user.email,
        template: "course_completed",
        dedupeKey: `course_completed:${userId}:${courseId}`,
        vars: { firstName: user.firstName, courseTitle: course.title, catalogUrl: appUrl("/courses") },
      });
    }
  }
  return progress;
}
