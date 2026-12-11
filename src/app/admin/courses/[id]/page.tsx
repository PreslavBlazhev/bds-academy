import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, FileText, Globe, Plus, Trash2 } from "lucide-react";
import { AdminHeader, StatusBadge, KeyValue } from "@/components/admin/admin-ui";
import { CourseTabForm } from "@/components/admin/course-tab-form";
import { CourseImage } from "@/components/admin/course-image";
import { Alert, Badge, Card } from "@/components/ui/misc";
import { Button, LinkButton } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { requireUser } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { COURSE_FIELDS, COURSE_TABS, INSTRUCTOR_TABS, type CourseTab } from "@/features/admin/course-defs";
import { formValues, relationOptions } from "@/features/admin/resource-data";
import { courseFaqAction, duplicateCourseAction, lessonOrderAction, addLessonAction, quizAction, sectionAction, setCourseStatusAction } from "@/features/admin/course-actions";
import { canEditCourse } from "@/services/admin/course-access";
import { mediaUrl } from "@/lib/media";
import { cn } from "@/lib/cn";
import { formatDateTime, formatDuration } from "@/lib/format";

export const metadata = { title: "Редакция на курс" };

export default async function CourseEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; created?: string; saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/admin/courses/${id}`);
  if (!(await canEditCourse(user, id))) redirect("/admin/forbidden");
  const isAdmin = can(user.role, "courses.manage_all");
  const tabs = COURSE_TABS.filter((t) => isAdmin || INSTRUCTOR_TABS.includes(t.key));
  const tab = (tabs.find((t) => t.key === sp.tab)?.key ?? "basic") as CourseTab;
  const course = await db.course.findUnique({
    where: { id },
    include: {
      instructors: true,
      sections: { orderBy: { sortOrder: "asc" }, include: { lessons: { orderBy: { sortOrder: "asc" }, select: { id: true, title: true, type: true, isPreview: true, isHidden: true, durationSeconds: true, videoProvider: true } } } },
      faqs: { orderBy: { sortOrder: "asc" } },
      quizzes: { include: { _count: { select: { questions: true, attempts: true } }, lesson: { select: { title: true } } } },
      _count: { select: { accesses: true } },
    },
  });
  if (!course) notFound();
  const fields = COURSE_FIELDS[tab];
  let draft: { values: Record<string, string>; savedAt: string } | null = null;
  if (course.draftData && course.draftSavedAt) {
    try { const d = JSON.parse(course.draftData); if (d.tab === tab) draft = { values: d.values, savedAt: course.draftSavedAt.toISOString() }; } catch { /* повредена чернова се игнорира */ }
  }
  const instructors = tab === "basic" && isAdmin ? (await db.instructor.findMany({ orderBy: { name: "asc" } })).map((i) => ({ value: i.id, label: i.name })) : undefined;

  return (
    <div className="max-w-5xl">
      <AdminHeader
        back={{ href: "/admin/courses", label: "Курсове" }}
        title={course.title}
        description={<span className="inline-flex flex-wrap items-center gap-2"><StatusBadge status={course.status} />{course.isDemo && <Badge tone="warning">DEMO</Badge>}<span>{course._count.accesses} курсисти · версия {course.version} · промяна {formatDateTime(course.updatedAt)}</span></span>}
        actions={<LinkButton href={`/courses/${course.slug}?preview=1`} variant="outline" size="sm" target="_blank"><Eye className="h-4 w-4" aria-hidden /> Преглед</LinkButton>}
      />
      {sp.created && <Alert tone="success" className="mb-4">Курсът е създаден като чернова. Попълнете информацията по разделите.</Alert>}
      {sp.saved && <Alert tone="success" className="mb-4">Промените са запазени.</Alert>}
      {sp.error && <Alert tone="error" className="mb-4">{sp.error.slice(0, 300)}</Alert>}

      <nav aria-label="Раздели на курса" className="mb-6 overflow-x-auto border-b border-line">
        <ul className="flex gap-1">
          {tabs.map((t) => (
            <li key={t.key}>
              <Link href={`/admin/courses/${id}?tab=${t.key}`} aria-current={t.key === tab ? "page" : undefined} className={cn("block whitespace-nowrap border-b-2 px-3 py-2.5 text-[14px] font-semibold", t.key === tab ? "border-brand text-brand-deep" : "border-transparent text-muted hover:text-ink")}>{t.label}</Link>
            </li>
          ))}
        </ul>
      </nav>

      {fields && (
        <CourseTabForm
          courseId={id}
          tab={tab}
          fields={fields}
          values={formValues(fields, course as unknown as Record<string, unknown>)}
          relations={await relationOptions(fields)}
          version={course.version}
          instructors={instructors}
          instructorId={course.instructors[0]?.instructorId}
          draft={draft}
        />
      )}

      {tab === "curriculum" && (
        <div className="space-y-5">
          {course.sections.length === 0 && <Alert tone="info">Добавете първия модул, след това уроци в него.</Alert>}
          {course.sections.map((s, si) => (
            <Card key={s.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3">
                <form action={sectionAction} className="flex min-w-0 flex-1 items-center gap-2">
                  <input type="hidden" name="courseId" value={id} /><input type="hidden" name="sectionId" value={s.id} /><input type="hidden" name="op" value="rename" />
                  <span className="text-sm font-semibold text-muted">{si + 1}.</span>
                  <label className="sr-only" htmlFor={`st-${s.id}`}>Име на модула</label>
                  <Input id={`st-${s.id}`} name="title" defaultValue={s.title} className="h-9 min-w-0 flex-1 font-semibold" maxLength={160} />
                  <Button type="submit" variant="ghost" size="sm">Преименувай</Button>
                </form>
                {s.isHidden && <Badge tone="warning">Скрит</Badge>}
                {(["up", "down", "toggle", "delete"] as const).map((op) => (
                  <form key={op} action={sectionAction}>
                    <input type="hidden" name="courseId" value={id} /><input type="hidden" name="sectionId" value={s.id} /><input type="hidden" name="op" value={op} />
                    <button type="submit" disabled={(op === "up" && si === 0) || (op === "down" && si === course.sections.length - 1)} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-white hover:text-ink disabled:opacity-30" aria-label={{ up: "Премести нагоре", down: "Премести надолу", toggle: s.isHidden ? "Покажи модула" : "Скрий модула", delete: "Изтрий модула" }[op]}>
                      {op === "up" ? <ArrowUp className="h-4 w-4" aria-hidden /> : op === "down" ? <ArrowDown className="h-4 w-4" aria-hidden /> : op === "toggle" ? (s.isHidden ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />) : <Trash2 className="h-4 w-4" aria-hidden />}
                    </button>
                  </form>
                ))}
              </div>
              <ul className="divide-y divide-line">
                {s.lessons.map((l, li) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                    <Link href={`/admin/courses/${id}/lessons/${l.id}`} className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink hover:text-brand-hover hover:underline">{l.title}</Link>
                    {l.isPreview && <Badge tone="brand">Безплатен преглед</Badge>}
                    {l.isHidden && <Badge tone="warning">Скрит</Badge>}
                    <span className="w-14 text-right text-sm text-muted tabular">{l.durationSeconds ? formatDuration(l.durationSeconds) : ""}</span>
                    {(["up", "down"] as const).map((op) => (
                      <form key={op} action={lessonOrderAction}>
                        <input type="hidden" name="lessonId" value={l.id} /><input type="hidden" name="op" value={op} />
                        <button type="submit" disabled={(op === "up" && li === 0) || (op === "down" && li === s.lessons.length - 1)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface disabled:opacity-30" aria-label={op === "up" ? `Премести „${l.title}“ нагоре` : `Премести „${l.title}“ надолу`}>
                          {op === "up" ? <ArrowUp className="h-4 w-4" aria-hidden /> : <ArrowDown className="h-4 w-4" aria-hidden />}
                        </button>
                      </form>
                    ))}
                  </li>
                ))}
                <li className="px-4 py-3">
                  <form action={addLessonAction} className="flex flex-wrap gap-2">
                    <input type="hidden" name="sectionId" value={s.id} />
                    <label className="sr-only" htmlFor={`nl-${s.id}`}>Заглавие на новия урок</label>
                    <Input id={`nl-${s.id}`} name="title" placeholder="Заглавие на нов урок" className="h-9 w-72" maxLength={160} />
                    <Button type="submit" variant="outline" size="sm"><Plus className="h-4 w-4" aria-hidden /> Добави урок</Button>
                  </form>
                </li>
              </ul>
            </Card>
          ))}
          <form action={sectionAction} className="flex flex-wrap gap-2 rounded-[var(--radius-card)] border border-dashed border-line-strong p-4">
            <input type="hidden" name="courseId" value={id} /><input type="hidden" name="op" value="add" />
            <label className="sr-only" htmlFor="new-section">Име на новия модул</label>
            <Input id="new-section" name="title" placeholder="Име на нов модул" className="h-10 w-72" maxLength={160} />
            <Button type="submit"><Plus className="h-4 w-4" aria-hidden /> Добави модул</Button>
          </form>
        </div>
      )}

      {tab === "media" && (
        <div className="space-y-8">
          <Card className="p-6"><h2 className="mb-4 font-bold">Изображение на курса</h2><CourseImage courseId={id} url={mediaUrl(course.imageKey)} /></Card>
          <Card className="p-6">
            <h2 className="mb-4 font-bold">Често задавани въпроси за курса</h2>
            <ul className="mb-6 divide-y divide-line">
              {course.faqs.map((f) => (
                <li key={f.id} className="flex gap-4 py-3">
                  <div className="min-w-0 flex-1"><p className="font-semibold text-ink">{f.question}</p><p className="text-sm text-body">{f.answer}</p></div>
                  <form action={courseFaqAction}><input type="hidden" name="courseId" value={id} /><input type="hidden" name="faqId" value={f.id} /><input type="hidden" name="op" value="delete" /><Button type="submit" variant="ghost" size="sm">Изтрий</Button></form>
                </li>
              ))}
              {course.faqs.length === 0 && <li className="py-2 text-sm text-muted">Няма въпроси.</li>}
            </ul>
            <form action={courseFaqAction} className="grid gap-3">
              <input type="hidden" name="courseId" value={id} /><input type="hidden" name="op" value="add" />
              <label className="text-sm font-semibold" htmlFor="faq-q">Въпрос</label><Input id="faq-q" name="question" maxLength={300} required />
              <label className="text-sm font-semibold" htmlFor="faq-a">Отговор</label><Textarea id="faq-a" name="answer" rows={3} maxLength={3000} required />
              <div><Button type="submit" variant="outline" size="sm">Добави въпрос</Button></div>
            </form>
          </Card>
        </div>
      )}

      {tab === "quizzes" && (
        <div className="space-y-4">
          {course.quizzes.map((q) => (
            <Card key={q.id} className="flex flex-wrap items-center gap-4 p-5">
              <div className="min-w-0 flex-1">
                <Link href={`/admin/courses/${id}/quizzes/${q.id}`} className="font-semibold text-ink hover:underline">{q.title}</Link>
                <p className="text-sm text-muted">{q._count.questions} въпроса · {q._count.attempts} опита · праг {q.passingScore}%{q.lesson ? ` · към урок „${q.lesson.title}“` : ""}</p>
              </div>
              {!q.isPublished && <Badge tone="warning">Скрит</Badge>}
              <LinkButton href={`/admin/courses/${id}/quizzes/${q.id}`} variant="outline" size="sm">Редактирай</LinkButton>
            </Card>
          ))}
          <form action={quizAction} className="flex flex-wrap gap-2 rounded-[var(--radius-card)] border border-dashed border-line-strong p-4">
            <input type="hidden" name="courseId" value={id} /><input type="hidden" name="op" value="create" />
            <label className="sr-only" htmlFor="quiz-title">Заглавие на теста</label>
            <Input id="quiz-title" name="title" placeholder="Заглавие на нов тест" className="h-10 w-72" maxLength={160} />
            <Button type="submit"><Plus className="h-4 w-4" aria-hidden /> Нов тест</Button>
          </form>
        </div>
      )}

      {tab === "publish" && (
        <Card className="mt-8 p-6">
          <h2 className="mb-4 font-bold">Статус на публикуване</h2>
          <KeyValue items={[["Текущ статус", <StatusBadge key="s" status={course.status} />], ["Публикуван на", course.publishedAt ? formatDateTime(course.publishedAt) : "—"], ["Планиран за", course.publishAt ? formatDateTime(course.publishAt) : "—"], ["Архивиран", course.archivedAt ? formatDateTime(course.archivedAt) : "—"]]} />
          <p className="mt-4 text-sm text-muted">Скрит курс не се показва в каталога, но курсистите с достъп продължават да учат. Архивираният курс остава достъпен за вече записаните.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {can(user.role, "courses.publish") && (course.status !== "PUBLISHED"
              ? <StatusForm id={id} op="publish" label="Публикувай" variant="primary" />
              : <StatusForm id={id} op="draft" label="Върни в чернова" />)}
            {can(user.role, "courses.publish") && course.status !== "HIDDEN" && <StatusForm id={id} op="hide" label="Скрий от каталога" />}
            {can(user.role, "courses.publish") && (course.status === "ARCHIVED" ? <StatusForm id={id} op="restore" label="Възстанови от архива" /> : <StatusForm id={id} op="archive" label="Архивирай" variant="danger" />)}
            {isAdmin && <form action={duplicateCourseAction}><input type="hidden" name="courseId" value={id} /><Button type="submit" variant="ghost">Дублирай курса</Button></form>}
          </div>
        </Card>
      )}
    </div>
  );
}

function StatusForm({ id, op, label, variant = "outline" }: { id: string; op: string; label: string; variant?: "primary" | "outline" | "danger" }) {
  return (
    <form action={setCourseStatusAction}>
      <input type="hidden" name="courseId" value={id} /><input type="hidden" name="op" value={op} />
      <Button type="submit" variant={variant} size={op === "publish" ? "lg" : "md"}>{op === "publish" && <Globe className="h-4 w-4" aria-hidden />}{label}</Button>
    </form>
  );
}
