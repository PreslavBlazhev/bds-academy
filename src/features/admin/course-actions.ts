"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertUser, ForbiddenError } from "@/lib/auth/current";
import { assertCourseAccess } from "@/services/admin/course-access";
import { can } from "@/lib/permissions";
import { audit } from "@/services/audit";
import { parseFields } from "@/features/admin/parse-fields";
import { COURSE_FIELDS, LESSON_FIELDS, type CourseTab } from "@/features/admin/course-defs";
import { slugify } from "@/lib/format";
import type { FormState } from "@/lib/validation/auth";

const id = z.string().min(5).max(40);

async function staff() {
  const user = await assertUser();
  if (!can(user.role, "courses.manage_all") && !can(user.role, "courses.manage_assigned")) throw new ForbiddenError();
  return user;
}

const touch = (courseId: string) => {
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/", "layout");
};

export async function createCourseAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await assertUser();
  if (!can(user.role, "courses.manage_all")) return { error: "Нямате права да създавате курсове." };
  const title = String(fd.get("title") ?? "").trim().slice(0, 160);
  if (title.length < 3) return { fieldErrors: { title: "Въведете заглавие (поне 3 символа)." } };
  let slug = slugify(title).slice(0, 100) || "kurs";
  if (await db.course.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
  const course = await db.course.create({ data: { title, slug, shortDescription: "", status: "DRAFT" } });
  await audit({ actorId: user.id, action: "course.create", entityType: "Course", entityId: course.id, summary: title });
  redirect(`/admin/courses/${course.id}?tab=basic&created=1`);
}

export async function saveCourseTabAction(_p: FormState, fd: FormData): Promise<FormState & { version?: number }> {
  const user = await staff();
  const courseId = id.parse(fd.get("courseId"));
  const tab = String(fd.get("tab")) as CourseTab;
  const fields = COURSE_FIELDS[tab];
  if (!fields) return { error: "Непознат раздел." };
  try {
    await assertCourseAccess(user, courseId, tab);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) return { error: "Курсът не е намерен." };
  const version = Number(fd.get("version"));
  if (version !== course.version && fd.get("force") !== "1") {
    return { error: "Курсът е променен от друг потребител или в друг раздел, докато редактирахте. Презаредете страницата, за да видите последната версия, или запазете отново, за да презапишете.", version: -1 };
  }
  const { data, errors } = parseFields(fields, fd);
  if (tab === "pricing") {
    if (data.isFree) { data.priceCents = 0; data.salePriceCents = null; }
    else if (!data.priceCents) errors.priceCents = "Въведете цена или маркирайте курса като безплатен.";
    if (data.salePriceCents != null && typeof data.priceCents === "number" && (data.salePriceCents as number) >= data.priceCents) errors.salePriceCents = "Промоционалната цена трябва да е по-ниска от редовната.";
    if (data.saleStartsAt && data.saleEndsAt && (data.saleEndsAt as Date) <= (data.saleStartsAt as Date)) errors.saleEndsAt = "Краят е преди началото.";
    if (data.accessType === "DAYS" && !(Number(data.accessDays) > 0)) errors.accessDays = "Въведете брой дни.";
    if (data.accessType === "FIXED_DATE" && !data.accessEndsAt) errors.accessEndsAt = "Въведете дата.";
    if (data.accessType !== "DAYS") data.accessDays = null;
    if (data.accessType !== "FIXED_DATE") data.accessEndsAt = null;
  }
  if (tab === "certificate") {
    const p = Number(data.certMinProgress ?? 100);
    if (p < 0 || p > 100) errors.certMinProgress = "Между 0 и 100.";
    data.certMinProgress = p;
    if (data.certMinScore != null && (Number(data.certMinScore) < 0 || Number(data.certMinScore) > 100)) errors.certMinScore = "Между 0 и 100.";
  }
  if (tab === "basic" && data.slug !== course.slug && (await db.course.findUnique({ where: { slug: String(data.slug) } }))) errors.slug = "Този адрес вече се използва.";
  if (Object.keys(errors).length) return { fieldErrors: errors, error: "Проверете маркираните полета." };

  const updated = await db.course.update({ where: { id: courseId }, data: { ...data, version: { increment: 1 }, draftData: null, draftSavedAt: null } });
  if (tab === "basic") {
    const instructorId = String(fd.get("instructorId") ?? "");
    if (can(user.role, "courses.manage_all")) {
      await db.courseInstructor.deleteMany({ where: { courseId, ...(instructorId ? { instructorId: { not: instructorId } } : {}) } });
      if (instructorId) {
        const inst = await db.instructor.findUnique({ where: { id: instructorId } });
        if (inst) await db.courseInstructor.upsert({ where: { courseId_instructorId: { courseId, instructorId } }, create: { courseId, instructorId, userId: inst.userId, isPrimary: true }, update: { userId: inst.userId } });
      }
    }
  }
  await audit({ actorId: user.id, action: `course.update.${tab}`, entityType: "Course", entityId: courseId, summary: updated.title });
  touch(courseId);
  return { ok: true, message: "Запазено.", version: updated.version };
}

/** Автоматично запазена чернова на раздел (без промяна на публичните данни). */
export async function autosaveDraftAction(courseId: string, tab: string, values: Record<string, string>) {
  const user = await staff();
  await assertCourseAccess(user, id.parse(courseId));
  const json = JSON.stringify({ tab, values, by: user.id }).slice(0, 200_000);
  await db.course.update({ where: { id: courseId }, data: { draftData: json, draftSavedAt: new Date() } });
  return { savedAt: new Date().toISOString() };
}

export async function setCourseStatusAction(fd: FormData) {
  const user = await staff();
  const courseId = id.parse(fd.get("courseId"));
  const op = z.enum(["publish", "draft", "hide", "archive", "restore"]).parse(fd.get("op"));
  if (!can(user.role, "courses.publish")) throw new ForbiddenError("Само администратор може да публикува курсове.");
  const course = await db.course.findUniqueOrThrow({ where: { id: courseId }, include: { sections: { include: { _count: { select: { lessons: true } } } } } });
  if (op === "publish") {
    const problems: string[] = [];
    if (!course.shortDescription) problems.push("кратко описание");
    if (!course.sections.some((s) => s._count.lessons > 0)) problems.push("поне един урок");
    if (!course.isFree && course.priceCents <= 0) problems.push("цена");
    if (problems.length) redirect(`/admin/courses/${courseId}?tab=publish&error=${encodeURIComponent(`Преди публикуване добавете: ${problems.join(", ")}.`)}`);
  }
  const status = { publish: "PUBLISHED", draft: "DRAFT", hide: "HIDDEN", archive: "ARCHIVED", restore: "DRAFT" }[op] as "PUBLISHED" | "DRAFT" | "HIDDEN" | "ARCHIVED";
  await db.course.update({
    where: { id: courseId },
    data: { status, version: { increment: 1 }, ...(op === "publish" && !course.publishedAt ? { publishedAt: new Date() } : {}), ...(op === "archive" ? { archivedAt: new Date() } : {}), ...(op === "restore" ? { archivedAt: null } : {}) },
  });
  await audit({ actorId: user.id, action: `course.${op}`, entityType: "Course", entityId: courseId, summary: course.title });
  touch(courseId);
  redirect(`/admin/courses/${courseId}?tab=publish&saved=1`);
}

export async function duplicateCourseAction(fd: FormData) {
  const user = await staff();
  if (!can(user.role, "courses.manage_all")) throw new ForbiddenError();
  const courseId = id.parse(fd.get("courseId"));
  const src = await db.course.findUniqueOrThrow({ where: { id: courseId }, include: { sections: { include: { lessons: true } }, faqs: true } });
  const { id: _i, slug, createdAt: _c, updatedAt: _u, publishedAt: _p, archivedAt: _a, popularity: _pop, version: _v, draftData: _d, draftSavedAt: _ds, ...rest } = src;
  void _i; void _c; void _u; void _p; void _a; void _pop; void _v; void _d; void _ds;
  const { sections, faqs, ...base } = rest;
  const copy = await db.$transaction(async (tx) => {
    const c = await tx.course.create({ data: { ...base, title: `${src.title} (копие)`, slug: `${slug}-kopie-${Date.now().toString(36)}`, status: "DRAFT", isFeatured: false } });
    for (const s of sections) {
      const ns = await tx.courseSection.create({ data: { courseId: c.id, title: s.title, summary: s.summary, sortOrder: s.sortOrder, isHidden: s.isHidden } });
      for (const l of s.lessons) {
        const { id: _li, sectionId: _sid, createdAt: _lc, updatedAt: _lu, ...lrest } = l;
        void _li; void _sid; void _lc; void _lu;
        await tx.lesson.create({ data: { ...lrest, sectionId: ns.id } });
      }
    }
    for (const f of faqs) await tx.courseFAQ.create({ data: { courseId: c.id, question: f.question, answer: f.answer, sortOrder: f.sortOrder } });
    return c;
  });
  await audit({ actorId: user.id, action: "course.duplicate", entityType: "Course", entityId: copy.id, summary: `от ${src.title}` });
  redirect(`/admin/courses/${copy.id}?tab=basic&created=1`);
}

export async function setCourseImageAction(courseId: string, mediaId: string | null) {
  const user = await staff();
  await assertCourseAccess(user, id.parse(courseId), "media");
  if (mediaId) {
    const m = await db.mediaAsset.findUnique({ where: { id: mediaId } });
    if (!m || m.kind !== "IMAGE" || m.visibility !== "PUBLIC") throw new Error("Невалидно изображение.");
    await db.course.update({ where: { id: courseId }, data: { imageKey: m.storageKey } });
  } else {
    await db.course.update({ where: { id: courseId }, data: { imageKey: null } });
  }
  await audit({ actorId: user.id, action: "course.image", entityType: "Course", entityId: courseId });
  touch(courseId);
}

// ── Модули (секции) и уроци ──
export async function sectionAction(fd: FormData) {
  const user = await staff();
  const courseId = id.parse(fd.get("courseId"));
  await assertCourseAccess(user, courseId, "curriculum");
  const op = z.enum(["add", "rename", "delete", "up", "down", "toggle"]).parse(fd.get("op"));
  const sectionId = String(fd.get("sectionId") ?? "");
  const sections = await db.courseSection.findMany({ where: { courseId }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { lessons: true } } } });
  let notice = "";
  if (op === "add") {
    const title = String(fd.get("title") ?? "").trim().slice(0, 160) || `Модул ${sections.length + 1}`;
    await db.courseSection.create({ data: { courseId, title, sortOrder: sections.length } });
  } else {
    const s = sections.find((x) => x.id === sectionId);
    if (!s) redirect(`/admin/courses/${courseId}?tab=curriculum`);
    if (op === "rename") await db.courseSection.update({ where: { id: s.id }, data: { title: String(fd.get("title") ?? "").trim().slice(0, 160) || s.title } });
    if (op === "toggle") await db.courseSection.update({ where: { id: s.id }, data: { isHidden: !s.isHidden } });
    if (op === "delete") {
      if (s._count.lessons > 0) notice = "Модулът съдържа уроци. Преместете или изтрийте уроците първо.";
      else await db.courseSection.delete({ where: { id: s.id } });
    }
    if (op === "up" || op === "down") await reorder(sections.map((x) => x.id), s.id, op, (oid, i) => db.courseSection.update({ where: { id: oid }, data: { sortOrder: i } }));
  }
  await audit({ actorId: user.id, action: `section.${op}`, entityType: "Course", entityId: courseId });
  touch(courseId);
  redirect(`/admin/courses/${courseId}?tab=curriculum${notice ? `&error=${encodeURIComponent(notice)}` : ""}`);
}

async function reorder(ids: string[], target: string, dir: "up" | "down", write: (id: string, i: number) => Promise<unknown>) {
  const i = ids.indexOf(target);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await db.$transaction(async () => { for (let k = 0; k < ids.length; k++) await write(ids[k], k); });
}

export async function lessonOrderAction(fd: FormData) {
  const user = await staff();
  const lessonId = id.parse(fd.get("lessonId"));
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, include: { section: true } });
  await assertCourseAccess(user, lesson.section.courseId, "curriculum");
  const op = z.enum(["up", "down", "delete", "add"]).parse(fd.get("op"));
  if (op === "delete") {
    const progress = await db.lessonProgress.count({ where: { lessonId } });
    if (progress > 0 && fd.get("confirm") !== "1") redirect(`/admin/courses/${lesson.section.courseId}?tab=curriculum&error=${encodeURIComponent(`Урокът има прогрес на ${progress} курсисти. Скрийте го вместо да го изтривате.`)}`);
    await db.lesson.delete({ where: { id: lessonId } });
  } else if (op === "up" || op === "down") {
    const siblings = await db.lesson.findMany({ where: { sectionId: lesson.sectionId }, orderBy: { sortOrder: "asc" }, select: { id: true } });
    await reorder(siblings.map((s) => s.id), lessonId, op, (oid, i) => db.lesson.update({ where: { id: oid }, data: { sortOrder: i } }));
  }
  await audit({ actorId: user.id, action: `lesson.${op}`, entityType: "Lesson", entityId: lessonId });
  touch(lesson.section.courseId);
  redirect(`/admin/courses/${lesson.section.courseId}?tab=curriculum`);
}

export async function addLessonAction(fd: FormData) {
  const user = await staff();
  const sectionId = id.parse(fd.get("sectionId"));
  const section = await db.courseSection.findUniqueOrThrow({ where: { id: sectionId }, include: { _count: { select: { lessons: true } } } });
  await assertCourseAccess(user, section.courseId, "curriculum");
  const title = String(fd.get("title") ?? "").trim().slice(0, 160) || "Нов урок";
  let slug = slugify(title).slice(0, 100) || "urok";
  if (await db.lesson.findFirst({ where: { section: { courseId: section.courseId }, slug } })) slug = `${slug}-${Date.now().toString(36)}`;
  const lesson = await db.lesson.create({ data: { sectionId, title, slug, type: "TEXT", sortOrder: section._count.lessons } });
  await audit({ actorId: user.id, action: "lesson.create", entityType: "Lesson", entityId: lesson.id, summary: title });
  touch(section.courseId);
  redirect(`/admin/courses/${section.courseId}/lessons/${lesson.id}`);
}

export async function saveLessonAction(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await staff();
  const lessonId = id.parse(fd.get("lessonId"));
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, include: { section: true } });
  try {
    await assertCourseAccess(user, lesson.section.courseId, "curriculum");
  } catch (e) {
    return { error: (e as Error).message };
  }
  const { data, errors } = parseFields(LESSON_FIELDS, fd);
  // Нормализиране на YouTube/Vimeo адрес до ID
  if (data.videoProvider === "YOUTUBE" && typeof data.videoRef === "string") {
    const m = /(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,20})/.exec(data.videoRef);
    data.videoRef = m ? m[1] : data.videoRef;
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(String(data.videoRef))) errors.videoRef = "Невалиден YouTube адрес или ID.";
  }
  if (data.videoProvider === "VIMEO" && typeof data.videoRef === "string") {
    const m = /(\d{6,12})/.exec(data.videoRef);
    data.videoRef = m ? m[1] : data.videoRef;
    if (!/^\d{6,12}$/.test(String(data.videoRef))) errors.videoRef = "Невалиден Vimeo адрес или ID.";
  }
  if (data.videoProvider === "LOCAL") {
    const v = String(fd.get("localVideoId") || data.videoRef || "");
    const asset = v ? await db.mediaAsset.findUnique({ where: { id: v } }) : null;
    if (!asset || asset.kind !== "VIDEO") errors.videoRef = "Качете видео файл.";
    else data.videoRef = asset.id;
  }
  if (data.videoProvider === "NONE") data.videoRef = null;
  const subs = String(fd.get("subtitlesKey") ?? "");
  data.subtitlesKey = subs || null;
  const sectionId = String(fd.get("sectionId") ?? lesson.sectionId);
  if (sectionId !== lesson.sectionId) {
    const target = await db.courseSection.findUnique({ where: { id: sectionId } });
    if (!target || target.courseId !== lesson.section.courseId) errors.sectionId = "Невалиден модул.";
    else data.sectionId = sectionId;
  }
  if (data.slug !== lesson.slug && (await db.lesson.findFirst({ where: { section: { courseId: lesson.section.courseId }, slug: String(data.slug), id: { not: lessonId } } }))) errors.slug = "Има друг урок с този адрес в курса.";
  if (Object.keys(errors).length) return { fieldErrors: errors, error: "Проверете маркираните полета." };
  await db.lesson.update({ where: { id: lessonId }, data });
  await audit({ actorId: user.id, action: "lesson.update", entityType: "Lesson", entityId: lessonId, summary: String(data.title) });
  touch(lesson.section.courseId);
  return { ok: true, message: "Урокът е запазен." };
}

export async function lessonResourceAction(fd: FormData) {
  const user = await staff();
  const lessonId = id.parse(fd.get("lessonId"));
  const lesson = await db.lesson.findUniqueOrThrow({ where: { id: lessonId }, include: { section: true } });
  await assertCourseAccess(user, lesson.section.courseId, "curriculum");
  const op = z.enum(["add", "remove"]).parse(fd.get("op"));
  if (op === "add") {
    const mediaId = id.parse(fd.get("mediaId"));
    const media = await db.mediaAsset.findUniqueOrThrow({ where: { id: mediaId } });
    const count = await db.lessonResource.count({ where: { lessonId } });
    await db.lessonResource.create({ data: { lessonId, mediaId, title: String(fd.get("title") || media.filename).slice(0, 160), sortOrder: count } });
  } else {
    await db.lessonResource.deleteMany({ where: { id: id.parse(fd.get("resourceId")), lessonId } });
  }
  await audit({ actorId: user.id, action: `lesson.resource.${op}`, entityType: "Lesson", entityId: lessonId });
  revalidatePath(`/admin/courses/${lesson.section.courseId}/lessons/${lessonId}`);
}

export async function courseFaqAction(fd: FormData) {
  const user = await staff();
  const courseId = id.parse(fd.get("courseId"));
  await assertCourseAccess(user, courseId, "media");
  const op = z.enum(["add", "delete"]).parse(fd.get("op"));
  if (op === "add") {
    const q = String(fd.get("question") ?? "").trim().slice(0, 300);
    const a = String(fd.get("answer") ?? "").trim().slice(0, 3000);
    if (q && a) await db.courseFAQ.create({ data: { courseId, question: q, answer: a, sortOrder: await db.courseFAQ.count({ where: { courseId } }) } });
  } else {
    await db.courseFAQ.deleteMany({ where: { id: id.parse(fd.get("faqId")), courseId } });
  }
  touch(courseId);
  redirect(`/admin/courses/${courseId}?tab=media`);
}

// ── Тестове ──
export async function quizAction(fd: FormData) {
  const user = await staff();
  const courseId = id.parse(fd.get("courseId"));
  await assertCourseAccess(user, courseId, "quizzes");
  const op = z.enum(["create", "save", "delete"]).parse(fd.get("op"));
  if (op === "create") {
    const q = await db.quiz.create({ data: { courseId, title: String(fd.get("title") || "Нов тест").slice(0, 160), isPublished: false } });
    redirect(`/admin/courses/${courseId}/quizzes/${q.id}`);
  }
  const quizId = id.parse(fd.get("quizId"));
  const quiz = await db.quiz.findUniqueOrThrow({ where: { id: quizId } });
  if (quiz.courseId !== courseId) throw new ForbiddenError();
  if (op === "delete") {
    const attempts = await db.quizAttempt.count({ where: { quizId } });
    if (attempts > 0) {
      await db.quiz.update({ where: { id: quizId }, data: { isPublished: false } });
      redirect(`/admin/courses/${courseId}/quizzes/${quizId}?notice=${encodeURIComponent("Тестът има опити и не може да се изтрие — скрит е.")}`);
    }
    await db.quiz.delete({ where: { id: quizId } });
    redirect(`/admin/courses/${courseId}?tab=quizzes`);
  }
  const num = (k: string, d: number | null, min: number, max: number) => {
    const v = String(fd.get(k) ?? "").trim();
    if (!v) return d;
    const n = Number(v);
    return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : d;
  };
  const lessonId = String(fd.get("lessonId") ?? "");
  await db.quiz.update({
    where: { id: quizId },
    data: {
      title: String(fd.get("title") || quiz.title).slice(0, 160),
      description: String(fd.get("description") ?? "").slice(0, 2000) || null,
      passingScore: num("passingScore", 70, 0, 100)!,
      maxAttempts: num("maxAttempts", null, 1, 100),
      timeLimitMinutes: num("timeLimitMinutes", null, 1, 600),
      shuffleQuestions: fd.get("shuffleQuestions") === "on",
      showAnswers: z.enum(["NEVER", "AFTER_SUBMIT", "AFTER_PASS"]).catch("AFTER_PASS").parse(fd.get("showAnswers")),
      isRequired: fd.get("isRequired") === "on",
      isPublished: fd.get("isPublished") === "on",
      lessonId: lessonId || null,
    },
  });
  await audit({ actorId: user.id, action: "quiz.update", entityType: "Quiz", entityId: quizId });
  touch(courseId);
  redirect(`/admin/courses/${courseId}/quizzes/${quizId}?saved=1`);
}

/**
 * Въпрос: отговорите се въвеждат по един на ред; верните започват със „*“.
 * Пример:  * Вярно   /   Грешно
 */
export async function questionAction(fd: FormData) {
  const user = await staff();
  const quizId = id.parse(fd.get("quizId"));
  const quiz = await db.quiz.findUniqueOrThrow({ where: { id: quizId } });
  await assertCourseAccess(user, quiz.courseId, "quizzes");
  const op = z.enum(["save", "delete", "up", "down"]).parse(fd.get("op"));
  const back = (msg?: string) => redirect(`/admin/courses/${quiz.courseId}/quizzes/${quizId}${msg ? `?error=${encodeURIComponent(msg)}` : "?saved=1"}`);
  const questionId = String(fd.get("questionId") ?? "");
  if (op === "delete") {
    const answered = await db.quizAnswer.count({ where: { questionId } });
    if (answered > 0) back("Въпросът има отговори от курсисти и не може да се изтрие.");
    await db.question.deleteMany({ where: { id: questionId, quizId } });
    back();
  }
  if (op === "up" || op === "down") {
    const qs = await db.question.findMany({ where: { quizId }, orderBy: { sortOrder: "asc" }, select: { id: true } });
    await reorder(qs.map((q) => q.id), questionId, op, (oid, i) => db.question.update({ where: { id: oid }, data: { sortOrder: i } }));
    back();
  }
  const type = z.enum(["SINGLE", "MULTIPLE", "TRUE_FALSE", "TEXT"]).parse(fd.get("type"));
  const prompt = String(fd.get("prompt") ?? "").trim().slice(0, 1000);
  if (!prompt) back("Въведете текст на въпроса.");
  const points = Math.min(100, Math.max(1, Number(fd.get("points")) || 1));
  const explanation = String(fd.get("explanation") ?? "").trim().slice(0, 1000) || null;
  let options: { label: string; isCorrect: boolean }[] = [];
  if (type === "TRUE_FALSE") {
    const correct = fd.get("tf") === "false" ? "false" : "true";
    options = [{ label: "Вярно", isCorrect: correct === "true" }, { label: "Невярно", isCorrect: correct === "false" }];
  } else if (type !== "TEXT") {
    options = String(fd.get("options") ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 12).map((l) => ({ isCorrect: l.startsWith("*"), label: l.replace(/^\*\s*/, "").slice(0, 300) }));
    const correct = options.filter((o) => o.isCorrect).length;
    if (options.length < 2) back("Добавете поне два отговора (по един на ред).");
    if (correct === 0) back("Маркирайте верния отговор със „*“ в началото на реда.");
    if (type === "SINGLE" && correct > 1) back("При въпрос с един отговор трябва да има точно един верен.");
  }
  await db.$transaction(async (tx) => {
    let qid = questionId;
    if (qid) {
      const existing = await tx.question.findFirst({ where: { id: qid, quizId } });
      if (!existing) throw new ForbiddenError();
      const answered = await tx.quizAnswer.count({ where: { questionId: qid } });
      await tx.question.update({ where: { id: qid }, data: { type, prompt, points, explanation } });
      // Опциите се подменят само ако няма отговори (иначе старите отговори губят смисъл)
      if (answered === 0) {
        await tx.questionOption.deleteMany({ where: { questionId: qid } });
        for (const [i, o] of options.entries()) await tx.questionOption.create({ data: { questionId: qid, label: o.label, isCorrect: o.isCorrect, sortOrder: i } });
      }
    } else {
      const count = await tx.question.count({ where: { quizId } });
      const q = await tx.question.create({ data: { quizId, type, prompt, points, explanation, sortOrder: count } });
      qid = q.id;
      for (const [i, o] of options.entries()) await tx.questionOption.create({ data: { questionId: qid, label: o.label, isCorrect: o.isCorrect, sortOrder: i } });
    }
  });
  await audit({ actorId: user.id, action: "question.save", entityType: "Quiz", entityId: quizId });
  back();
}
