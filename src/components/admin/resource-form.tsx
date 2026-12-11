"use client";

import { useActionState, useState } from "react";
import { saveResourceAction } from "@/features/admin/resource-actions";
import type { FieldDef } from "@/features/admin/resource-defs";
import type { FormState } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { cn } from "@/lib/cn";
import { useUnsavedWarning } from "@/components/admin/use-unsaved";

export type RelationOptions = Partial<Record<"category" | "course" | "instructor", { value: string; label: string }[]>>;

export function ResourceForm({ resource, id, fields, values, relations }: { resource: string; id?: string; fields: FieldDef[]; values: Record<string, string | boolean>; relations: RelationOptions }) {
  const [s, action, pending] = useActionState<FormState, FormData>(saveResourceAction, {});
  const [dirty, setDirty] = useState(false);
  useUnsavedWarning(dirty && !pending);
  const [seenState, setSeenState] = useState(s);
  if (seenState !== s) { setSeenState(s); if (s.ok) setDirty(false); }
  return (
    <form action={action} onChange={() => setDirty(true)} className="space-y-6" noValidate>
      <input type="hidden" name="_resource" value={resource} />
      {id && <input type="hidden" name="_id" value={id} />}
      {s.error && <Alert tone="error">{s.error}</Alert>}
      {s.ok && s.message && <Alert tone="success">{s.message}</Alert>}
      <div className="grid gap-5 md:grid-cols-2">
        {fields.map((f) => {
          const v = values[f.name];
          const err = s.fieldErrors?.[f.name];
          if (f.type === "bool") return <div key={f.name} className="md:col-span-1 flex items-end pb-2"><Checkbox name={f.name} label={f.label} defaultChecked={!!v} /></div>;
          return (
            <Field key={f.name} label={f.label} error={err} hint={f.hint} required={f.required} className={cn((f.wide || f.type === "markdown") && "md:col-span-2")}>
              {(p) => {
                const common = { ...p, name: f.name, defaultValue: typeof v === "string" ? v : "" };
                switch (f.type) {
                  case "textarea": return <Textarea {...common} rows={4} maxLength={f.max} />;
                  case "list": return <Textarea {...common} rows={5} />;
                  case "markdown": return <MarkdownEditor {...common} />;
                  case "select": return <Select {...common}>{!f.required && <option value="">—</option>}{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
                  case "relation": return <Select {...common}><option value="">—</option>{(relations[f.relation!] ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
                  case "datetime": return <Input {...common} type="datetime-local" />;
                  case "number": return <Input {...common} type="number" min={0} step={1} inputMode="numeric" />;
                  case "money": return <Input {...common} inputMode="decimal" placeholder="0,00" />;
                  case "url": return <Input {...common} type="text" inputMode="url" placeholder="https://" />;
                  case "slug": return <Input {...common} pattern="[a-z0-9-]+" placeholder="генерира се автоматично" />;
                  default: return <Input {...common} maxLength={f.max} />;
                }
              }}
            </Field>
          );
        })}
      </div>
      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-line bg-white/95 px-4 py-3 sm:-mx-8 sm:px-8">
        <Button type="submit" loading={pending}>{id ? "Запази промените" : "Създай"}</Button>
        {dirty && <span className="text-sm text-warning">Има незапазени промени</span>}
      </div>
    </form>
  );
}
