"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setCourseImageAction } from "@/features/admin/course-actions";
import { UploadField } from "@/components/admin/upload-field";
import { Button } from "@/components/ui/button";

export function CourseImage({ courseId, url }: { courseId: string; url: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const set = (mediaId: string | null) => start(async () => { try { await setCourseImageAction(courseId, mediaId); router.refresh(); } catch (e) { setError((e as Error).message); } });
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="aspect-[16/9] w-72 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="Текущо изображение на курса" className="h-full w-full object-cover" /> : <p className="grid h-full place-items-center text-sm text-muted">Няма изображение</p>}
      </div>
      <div className="space-y-3">
        <p className="text-sm text-muted">JPG, PNG или WebP до 8 MB. Препоръчителен размер 1600×900 px.</p>
        <UploadField accept=".jpg,.jpeg,.png,.webp" only="IMAGE" courseId={courseId} label="Качи изображение" onUploaded={(u) => set(u.id)} />
        {url && <Button type="button" variant="ghost" size="sm" loading={pending} onClick={() => set(null)}>Премахни изображението</Button>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </div>
  );
}
