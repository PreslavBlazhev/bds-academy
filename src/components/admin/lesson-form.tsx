"use client";

import { useActionState, useState } from "react";
import { saveLessonAction } from "@/features/admin/course-actions";
import type { FieldDef } from "@/features/admin/resource-defs";
import type { FormState } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { UploadField } from "@/components/admin/upload-field";
import { useUnsavedWarning } from "@/components/admin/use-unsaved";
import { cn } from "@/lib/cn";

export function LessonForm({ lessonId, courseId, fields, values, sections, sectionId, localVideo, subtitles }: {
  lessonId: string; courseId: string; fields: FieldDef[]; values: Record<string, string | boolean>; sections: { value: string; label: string }[]; sectionId: string;
  localVideo: { id: string; filename: string } | null; subtitles: { id: string; filename: string } | null;
}) {
  const [s, action, pending] = useActionState<FormState, FormData>(saveLessonAction, {});
  const [provider, setProvider] = useState(String(values.videoProvider || "NONE"));
  const [video, setVideo] = useState(localVideo);
  const [subs, setSubs] = useState(subtitles);
  const [dirty, setDirty] = useState(false);
  useUnsavedWarning(dirty && !pending && !s.ok);
  return (
    <form action={action} onChange={() => setDirty(true)} className="space-y-6" noValidate>
      <input type="hidden" name="lessonId" value={lessonId} />
      <input type="hidden" name="localVideoId" value={video?.id ?? ""} />
      <input type="hidden" name="subtitlesKey" value={subs?.id ?? ""} />
      {s.error && <Alert tone="error">{s.error}</Alert>}
      {s.ok && s.message && <Alert tone="success">{s.message}</Alert>}
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Модул" error={s.fieldErrors?.sectionId}>{(p) => <Select {...p} name="sectionId" defaultValue={sectionId}>{sections.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>}</Field>
        {fields.map((f) => {
          const v = values[f.name];
          if (f.type === "bool") return <div key={f.name} className="flex items-end pb-2"><Checkbox name={f.name} label={f.label} defaultChecked={!!v} /></div>;
          if (f.name === "videoRef" && (provider === "NONE" || provider === "LOCAL")) return <input key={f.name} type="hidden" name="videoRef" value={provider === "LOCAL" ? video?.id ?? "" : ""} />;
          return (
            <Field key={f.name} label={f.label} error={s.fieldErrors?.[f.name]} hint={f.hint} required={f.required} className={cn((f.wide || f.type === "markdown") && "md:col-span-2")}>
              {(p) => {
                const common = { ...p, name: f.name, defaultValue: typeof v === "string" ? v : "" };
                if (f.name === "videoProvider") return <Select {...common} onChange={(e) => setProvider(e.target.value)}>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
                switch (f.type) {
                  case "textarea": return <Textarea {...common} rows={3} />;
                  case "markdown": return <MarkdownEditor {...common} />;
                  case "select": return <Select {...common}>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
                  case "number": return <Input {...common} type="number" min={0} />;
                  default: return <Input {...common} maxLength={f.max} />;
                }
              }}
            </Field>
          );
        })}
      </div>
      {provider === "LOCAL" && (
        <div className="grid gap-5 rounded-[var(--radius-card)] border border-line p-5 md:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Видео файл (MP4 или WebM)</p>
            {video && <p className="mb-2 text-sm text-body">Текущо: {video.filename}</p>}
            <UploadField accept=".mp4,.m4v,.webm" only="VIDEO" courseId={courseId} label={video ? "Смени видеото" : "Качи видео"} onUploaded={(u) => { setVideo({ id: u.id, filename: u.filename }); setDirty(true); }} />
            <p className="mt-2 text-xs text-muted">Видеото се пази извън публичната папка и се предава само на курсисти с достъп.</p>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Субтитри (.vtt, по избор)</p>
            {subs && <p className="mb-2 text-sm text-body">Текущи: {subs.filename} <button type="button" className="ml-2 text-danger underline" onClick={() => { setSubs(null); setDirty(true); }}>премахни</button></p>}
            <UploadField accept=".vtt" only="SUBTITLE" courseId={courseId} label="Качи субтитри" onUploaded={(u) => { setSubs({ id: u.id, filename: u.filename }); setDirty(true); }} />
          </div>
        </div>
      )}
      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-line bg-white/95 px-4 py-3 sm:-mx-8 sm:px-8">
        <Button type="submit" loading={pending}>Запази урока</Button>
        {dirty && !s.ok && <span className="text-sm text-warning">Незапазени промени</span>}
      </div>
    </form>
  );
}
