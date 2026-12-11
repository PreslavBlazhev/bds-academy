"use client";

import { useRef } from "react";
import { lessonResourceAction } from "@/features/admin/course-actions";
import { UploadField } from "@/components/admin/upload-field";

/** Качва материал и веднага го прикачва към урока чрез server action. */
export function LessonResourceUpload({ lessonId, courseId }: { lessonId: string; courseId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const media = useRef<HTMLInputElement>(null);
  return (
    <form ref={form} action={lessonResourceAction}>
      <input type="hidden" name="lessonId" value={lessonId} />
      <input type="hidden" name="op" value="add" />
      <input ref={media} type="hidden" name="mediaId" />
      <UploadField accept=".pdf,.pptx,.docx,.xlsx,.zip,.txt" courseId={courseId} label="Качи материал" onUploaded={(u) => { if (media.current) media.current.value = u.id; form.current?.requestSubmit(); }} />
      <p className="mt-2 text-xs text-muted">PDF, PPTX, DOCX, XLSX, ZIP, TXT. Изтегляне само от курсисти с достъп.</p>
    </form>
  );
}
