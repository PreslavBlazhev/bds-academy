"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { autosaveDraftAction, saveCourseTabAction } from "@/features/admin/course-actions";
import type { FieldDef } from "@/features/admin/resource-defs";
import type { FormState } from "@/lib/validation/auth";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { useUnsavedWarning } from "@/components/admin/use-unsaved";
import type { RelationOptions } from "@/components/admin/resource-form";
import { cn } from "@/lib/cn";

type State = FormState & { version?: number };

export function CourseTabForm({ courseId, tab, fields, values, relations, version, instructors, instructorId, draft }: {
  courseId: string; tab: string; fields: FieldDef[]; values: Record<string, string | boolean>; relations: RelationOptions; version: number;
  instructors?: { value: string; label: string }[]; instructorId?: string; draft?: { values: Record<string, string>; savedAt: string } | null;
}) {
  const [s, action, pending] = useActionState<State, FormData>(saveCourseTabAction, {});
  const [ver, setVer] = useState(version);
  const [dirty, setDirty] = useState(false);
  const [autosaved, setAutosaved] = useState<string | null>(null);
  const [initial, setInitial] = useState(values);
  const form = useRef<HTMLFormElement>(null);
  useUnsavedWarning(dirty && !pending);
  const [seenState, setSeenState] = useState(s);
  if (seenState !== s) {
    setSeenState(s);
    if (s.ok && s.version) { setVer(s.version); setDirty(false); }
  }
  // Автоматично запазване на чернова на всеки 20 сек при промени (не променя публичния курс)
  useEffect(() => {
    if (!dirty) return;
    const t = window.setTimeout(async () => {
      if (!form.current) return;
      const fd = new FormData(form.current);
      const vals: Record<string, string> = {};
      fd.forEach((v, k) => { if (typeof v === "string" && !k.startsWith("$") && !["courseId", "tab", "version", "force"].includes(k)) vals[k] = v; });
      try { const r = await autosaveDraftAction(courseId, tab, vals); setAutosaved(r.savedAt); } catch { /* тиха грешка */ }
    }, 20000);
    return () => window.clearTimeout(t);
  }, [dirty, courseId, tab]);

  const conflict = s.version === -1;
  return (
    <form ref={form} action={action} onChange={() => setDirty(true)} className="space-y-6" noValidate key={JSON.stringify(initial)}>
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="tab" value={tab} />
      <input type="hidden" name="version" value={ver} />
      {conflict && <input type="hidden" name="force" value="1" />}
      {draft && !dirty && (
        <Alert tone="info">
          Има автоматично запазена чернова за този раздел ({new Date(draft.savedAt).toLocaleString("bg-BG")}).{" "}
          <button type="button" className="font-semibold underline" onClick={() => { setInitial({ ...values, ...draft.values }); setDirty(true); }}>Възстанови черновата</button>
        </Alert>
      )}
      {s.error && <Alert tone={conflict ? "warning" : "error"}>{s.error}</Alert>}
      {s.ok && s.message && <Alert tone="success">{s.message}</Alert>}
      <div className="grid gap-5 rounded-[var(--radius-card)] border border-line-strong bg-white p-5 shadow-[var(--shadow-soft)] sm:p-6 md:grid-cols-2">
        {tab === "basic" && instructors && (
          <Field label="Преподавател">
            {(p) => <Select {...p} name="instructorId" defaultValue={instructorId ?? ""}><option value="">—</option>{instructors.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>}
          </Field>
        )}
        {fields.map((f) => {
          const v = initial[f.name];
          if (f.type === "bool") return <div key={f.name} className="flex items-end pb-2"><Checkbox name={f.name} label={f.label} defaultChecked={!!v} /></div>;
          return (
            <Field key={f.name} label={f.label} error={s.fieldErrors?.[f.name]} hint={f.hint} required={f.required} className={cn((f.wide || f.type === "markdown") && "md:col-span-2")}>
              {(p) => {
                const common = { ...p, name: f.name, defaultValue: typeof v === "string" ? v : "" };
                switch (f.type) {
                  case "textarea": return <Textarea {...common} rows={3} maxLength={f.max} />;
                  case "list": return <Textarea {...common} rows={4} />;
                  case "markdown": return <MarkdownEditor {...common} />;
                  case "select": return <Select {...common}>{!f.required && <option value="">—</option>}{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
                  case "relation": return <Select {...common}><option value="">—</option>{(relations[f.relation!] ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
                  case "datetime": return <Input {...common} type="datetime-local" />;
                  case "number": return <Input {...common} type="number" min={0} step={1} />;
                  case "money": return <Input {...common} inputMode="decimal" placeholder="0,00" />;
                  case "url": return <Input {...common} inputMode="url" placeholder="https://" />;
                  default: return <Input {...common} maxLength={f.max} />;
                }
              }}
            </Field>
          );
        })}
      </div>
      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t-2 border-line-strong bg-white px-4 py-3 shadow-[0_-6px_16px_-10px_rgb(22_52_87/0.35)] sm:-mx-8 sm:px-8">
        <Button type="submit" loading={pending}><Save className="h-4 w-4" aria-hidden />{conflict ? "Запази въпреки промените" : "Запази промените"}</Button>
        {dirty ? <span className="text-sm text-warning">Незапазени промени{autosaved ? " · черновата е запазена автоматично" : ""}</span> : <span className="text-sm text-muted">Всички промени са запазени</span>}
      </div>
    </form>
  );
}
