import { notFound, redirect } from "next/navigation";
import { Eye, Trash2 } from "lucide-react";
import { AdminHeader } from "@/components/admin/admin-ui";
import { LessonForm } from "@/components/admin/lesson-form";
import { LessonResourceUpload } from "@/components/admin/lesson-resources";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Card } from "@/components/ui/misc";
import { Button, LinkButton } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { LESSON_FIELDS } from "@/features/admin/course-defs";
import { formValues } from "@/features/admin/resource-data";
import { lessonOrderAction, lessonResourceAction } from "@/features/admin/course-actions";
import { canEditCourse } from "@/services/admin/course-access";

export const metadata = { title: "Редакция на урок" };

export default async function LessonEditor({ params }: { params: Promise<{ id: string; lessonId: string }> }) {
  const { id, lessonId } = await params;
  const user = await requireUser(`/admin/courses/${id}`);
  if (!(await canEditCourse(user, id, "curriculum"))) redirect("/admin/forbidden");
  const lesson = await db.lesson.findUnique({ where: { id: lessonId }, include: { section: { include: { course: { select: { id: true, title: true, slug: true } } } }, resources: { orderBy: { sortOrder: "asc" }, include: { media: true } } } });
  if (!lesson || lesson.section.courseId !== id) notFound();
  const [sections, video, subs, progress] = await Promise.all([
    db.courseSection.findMany({ where: { courseId: id }, orderBy: { sortOrder: "asc" } }),
    lesson.videoProvider === "LOCAL" && lesson.videoRef ? db.mediaAsset.findUnique({ where: { id: lesson.videoRef } }) : null,
    lesson.subtitlesKey ? db.mediaAsset.findUnique({ where: { id: lesson.subtitlesKey } }) : null,
    db.lessonProgress.count({ where: { lessonId } }),
  ]);
  return (
    <div className="max-w-4xl">
      <AdminHeader
        back={{ href: `/admin/courses/${id}?tab=curriculum`, label: lesson.section.course.title }}
        title={lesson.title}
        description={`Модул: ${lesson.section.title}${progress ? ` · прогрес на ${progress} курсисти` : ""}`}
        actions={<LinkButton href={`/learn/${lesson.section.course.slug}/${lesson.slug}`} target="_blank" variant="outline" size="sm"><Eye className="h-4 w-4" aria-hidden /> Преглед</LinkButton>}
      />
      <LessonForm
        lessonId={lessonId}
        courseId={id}
        fields={LESSON_FIELDS}
        values={formValues(LESSON_FIELDS, lesson as unknown as Record<string, unknown>)}
        sections={sections.map((s) => ({ value: s.id, label: s.title }))}
        sectionId={lesson.sectionId}
        localVideo={video ? { id: video.id, filename: video.filename } : null}
        subtitles={subs ? { id: subs.id, filename: subs.filename } : null}
      />
      <Card className="mt-8 p-6">
        <h2 className="mb-4 font-bold">Материали към урока</h2>
        <ul className="mb-5 divide-y divide-line">
          {lesson.resources.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2.5 text-[15px]">
              <span className="min-w-0 flex-1 truncate">{r.title} <span className="text-sm text-muted">({r.media.filename})</span></span>
              <a href={`/api/media/${r.media.id}?download=1`} className="text-sm font-semibold text-brand-hover hover:underline">Изтегли</a>
              <form action={lessonResourceAction}><input type="hidden" name="lessonId" value={lessonId} /><input type="hidden" name="op" value="remove" /><input type="hidden" name="resourceId" value={r.id} /><Button type="submit" variant="ghost" size="sm">Премахни</Button></form>
            </li>
          ))}
          {lesson.resources.length === 0 && <li className="py-2 text-sm text-muted">Няма прикачени материали.</li>}
        </ul>
        <LessonResourceUpload lessonId={lessonId} courseId={id} />
      </Card>
      <form action={lessonOrderAction} className="mt-10 border-t border-line pt-6">
        <input type="hidden" name="lessonId" value={lessonId} /><input type="hidden" name="op" value="delete" />
        {progress > 0 && <input type="hidden" name="confirm" value="1" />}
        <ConfirmButton variant="danger" size="sm" message={progress ? `Урокът има прогрес на ${progress} курсисти — той ще бъде изтрит. Препоръчваме да скриете урока вместо това.` : "Изтриване на урока?"}>
          <Trash2 className="h-4 w-4" aria-hidden /> Изтрий урока
        </ConfirmButton>
      </form>
    </div>
  );
}
