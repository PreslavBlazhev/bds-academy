"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp } from "lucide-react";
import { saveHomeAction, saveNavAction, saveSettingsGroupAction, setBrandAssetAction } from "@/features/admin/settings-actions";
import type { SettingGroup } from "@/features/admin/settings-defs";
import type { FormState } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";
import { UploadField } from "@/components/admin/upload-field";

function Status({ s }: { s: FormState }) {
  return <>{s.error && <Alert tone="error">{s.error}</Alert>}{s.ok && s.message && <Alert tone="success">{s.message}</Alert>}</>;
}

export function SettingsGroupForm({ group, values }: { group: SettingGroup; values: Record<string, string | boolean | number> }) {
  const [s, action, pending] = useActionState<FormState, FormData>(saveSettingsGroupAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="_group" value={group.key} />
      <Status s={s} />
      <div className="grid gap-4 md:grid-cols-2">
        {group.fields.map((f) => f.type === "bool" ? (
          <div key={f.name} className="flex items-end pb-1 md:col-span-2"><Checkbox name={f.name} label={f.label} defaultChecked={!!values[f.name]} /></div>
        ) : (
          <Field key={f.name} label={f.label} hint={f.hint} error={s.fieldErrors?.[f.name]} className={f.type === "textarea" ? "md:col-span-2" : undefined}>
            {(p) => f.type === "textarea" ? <Textarea {...p} name={f.name} defaultValue={String(values[f.name] ?? "")} rows={3} maxLength={f.max} /> : <Input {...p} name={f.name} defaultValue={String(values[f.name] ?? "")} maxLength={f.max} type={f.type === "number" ? "number" : "text"} />}
          </Field>
        ))}
      </div>
      <Button type="submit" loading={pending}>Запази</Button>
    </form>
  );
}

export function BrandImage({ kind, url, label }: { kind: "logo" | "heroImage"; url: string | null; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (id: string | null) => start(async () => { await setBrandAssetAction(kind, id); router.refresh(); });
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="grid h-20 w-40 place-items-center overflow-hidden rounded-lg border border-line bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt={label} className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-muted">По подразбиране</span>}
      </div>
      <UploadField accept=".png,.jpg,.jpeg,.webp" only="IMAGE" label={`Качи ${label.toLowerCase()}`} onUploaded={(u) => set(u.id)} />
      {url && <Button type="button" variant="ghost" size="sm" loading={pending} onClick={() => set(null)}>Върни по подразбиране</Button>}
    </div>
  );
}

const SECTION_LABELS: Record<string, string> = { categories: "Направления", featured: "Препоръчани курсове", how: "Как работи", benefits: "Предимства", programs: "Учебни програми", upcoming: "Предстоящи обучения", faq: "Въпроси и отговори", cta: "Финален призив" };

export function HomeForm({ values, sections }: { values: Record<string, string>; sections: { key: string; visible: boolean }[] }) {
  const [s, action, pending] = useActionState<FormState, FormData>(saveHomeAction, {});
  const [order, setOrder] = useState(sections);
  const move = (i: number, d: -1 | 1) => setOrder((o) => { const n = [...o]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const text = (name: string, label: string, max: number, area = false) => (
    <Field label={label} error={s.fieldErrors?.[name]} className={area ? "md:col-span-2" : undefined}>
      {(p) => area ? <Textarea {...p} name={name} defaultValue={values[name]} rows={2} maxLength={max} /> : <Input {...p} name={name} defaultValue={values[name]} maxLength={max} />}
    </Field>
  );
  return (
    <form action={action} className="space-y-8">
      <Status s={s} />
      <div className="grid gap-4 md:grid-cols-2">
        {text("heroBadge", "Етикет над заглавието", 60)}
        {text("heroTitle", "Главно заглавие", 140)}
        {text("heroSubtitle", "Подзаглавие", 300, true)}
        {text("primaryCtaLabel", "Основен бутон — текст", 40)}
        {text("primaryCtaHref", "Основен бутон — адрес", 200)}
        {text("secondaryCtaLabel", "Втори бутон — текст", 40)}
        {text("secondaryCtaHref", "Втори бутон — адрес", 200)}
        {text("ctaTitle", "Финален призив — заглавие", 120)}
        {text("ctaText", "Финален призив — текст", 240, true)}
      </div>
      <fieldset>
        <legend className="mb-2 font-bold">Секции — подредба и видимост</legend>
        <input type="hidden" name="order" value={order.map((o) => o.key).join(",")} />
        <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
          {order.map((sec, i) => (
            <li key={sec.key} className="flex items-center gap-3 px-4 py-2.5">
              <Checkbox name={`visible_${sec.key}`} defaultChecked={sec.visible} label={SECTION_LABELS[sec.key] ?? sec.key} />
              <span className="flex-1" />
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-surface disabled:opacity-30" aria-label={`${SECTION_LABELS[sec.key]} нагоре`}><ArrowUp className="h-4 w-4" aria-hidden /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === order.length - 1} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-surface disabled:opacity-30" aria-label={`${SECTION_LABELS[sec.key]} надолу`}><ArrowDown className="h-4 w-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      </fieldset>
      <Button type="submit" loading={pending}>Запази началната страница</Button>
    </form>
  );
}

export function NavForm({ items, hidden }: { items: { id: string; label: string }[]; hidden: string[] }) {
  const [s, action, pending] = useActionState<FormState, FormData>(saveNavAction, {});
  return (
    <form action={action} className="space-y-4">
      <Status s={s} />
      <p className="text-sm text-muted">Отметнатите елементи се скриват от главното меню.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((i) => (
          <label key={i.id} className="flex items-center gap-2 text-[15px]"><input type="checkbox" name="hidden" value={i.id} defaultChecked={hidden.includes(i.id)} className="h-4 w-4 accent-[var(--color-brand)]" /> {i.label}</label>
        ))}
      </div>
      <Button type="submit" loading={pending}>Запази</Button>
    </form>
  );
}
