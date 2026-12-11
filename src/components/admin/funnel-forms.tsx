"use client";

import { useActionState, useState } from "react";
import { createFunnelAction, saveFunnelMetaAction, saveSectionAction } from "@/features/admin/funnel-actions";
import { fieldToText, parseSectionData, sectionDef } from "@/features/funnels/sections";
import type { FormState } from "@/lib/validation/auth";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";
import { useUnsavedWarning } from "@/components/admin/use-unsaved";

type Opt = { id: string; label: string };

function Status({ s }: { s: FormState }) {
  return <>{s.error && <Alert tone="error">{s.error}</Alert>}{s.ok && s.message && <Alert tone="success">{s.message}</Alert>}</>;
}

export function CreateFunnelForm({ courses }: { courses: Opt[] }) {
  const [s, action, pending] = useActionState<FormState, FormData>(createFunnelAction, {});
  return (
    <form action={action} className="grid gap-4 md:grid-cols-2">
      <Status s={s} />
      <Field label="Вътрешно име" error={s.fieldErrors?.name}>{(p) => <Input {...p} name="name" required maxLength={120} />}</Field>
      <Field label="Адрес (slug)" hint="Страницата ще е на /lp/<адрес>" error={s.fieldErrors?.slug}>{(p) => <Input {...p} name="slug" required maxLength={80} pattern="[a-z0-9-]+" />}</Field>
      <Field label="Курс">{(p) => <Select {...p} name="courseId"><option value="">— без курс —</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>}</Field>
      <Field label="Вид">{(p) => <Select {...p} name="kind"><option value="LP">Landing страница (/lp/…)</option><option value="OFFER">Оферта (/offers/…)</option></Select>}</Field>
      <div><Button type="submit" loading={pending}>Създай</Button></div>
    </form>
  );
}

export type FunnelMeta = { id: string; name: string; slug: string; kind: string; headline: string; subheadline: string; body: string; courseId: string; couponId: string; campaignId: string; startsAt: string; endsAt: string; seoTitle: string; seoDescription: string };

export function FunnelMetaForm({ v, courses, coupons, campaigns }: { v: FunnelMeta; courses: Opt[]; coupons: Opt[]; campaigns: Opt[] }) {
  const [s, action, pending] = useActionState<FormState, FormData>(saveFunnelMetaAction, {});
  const [dirty, setDirty] = useState(false);
  useUnsavedWarning(dirty && !pending);
  const fe = s.fieldErrors ?? {};
  return (
    <form action={(fd) => { setDirty(false); action(fd); }} onChange={() => setDirty(true)} className="space-y-4">
      <input type="hidden" name="id" value={v.id} />
      <Status s={s} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Вътрешно име">{(p) => <Input {...p} name="name" defaultValue={v.name} maxLength={120} />}</Field>
        <Field label="Адрес (slug)" error={fe.slug}>{(p) => <Input {...p} name="slug" defaultValue={v.slug} maxLength={80} />}</Field>
        <Field label="Главно заглавие" error={fe.headline} className="md:col-span-2">{(p) => <Input {...p} name="headline" defaultValue={v.headline} maxLength={160} />}</Field>
        <Field label="Подзаглавие" className="md:col-span-2">{(p) => <Textarea {...p} name="subheadline" defaultValue={v.subheadline} rows={2} maxLength={300} />}</Field>
        <Field label="Въвеждащ текст (по желание)" className="md:col-span-2">{(p) => <Textarea {...p} name="body" defaultValue={v.body} rows={3} maxLength={4000} />}</Field>
        <Field label="Вид">{(p) => <Select {...p} name="kind" defaultValue={v.kind}><option value="LP">Landing страница</option><option value="OFFER">Оферта</option></Select>}</Field>
        <Field label="Курс">{(p) => <Select {...p} name="courseId" defaultValue={v.courseId}><option value="">— без курс —</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>}</Field>
        <Field label="Промокод, който се прилага автоматично">{(p) => <Select {...p} name="couponId" defaultValue={v.couponId}><option value="">— няма —</option>{coupons.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>}</Field>
        <Field label="Кампания">{(p) => <Select {...p} name="campaignId" defaultValue={v.campaignId}><option value="">— няма —</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select>}</Field>
        <Field label="Активна от (Europe/Sofia)">{(p) => <Input {...p} type="datetime-local" name="startsAt" defaultValue={v.startsAt} />}</Field>
        <Field label="Активна до" error={fe.endsAt} hint="След тази дата страницата показва, че офертата е изтекла.">{(p) => <Input {...p} type="datetime-local" name="endsAt" defaultValue={v.endsAt} />}</Field>
        <Field label="SEO заглавие">{(p) => <Input {...p} name="seoTitle" defaultValue={v.seoTitle} maxLength={80} />}</Field>
        <Field label="SEO описание">{(p) => <Input {...p} name="seoDescription" defaultValue={v.seoDescription} maxLength={200} />}</Field>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Button type="submit" variant="outline" loading={pending}><Save className="h-4 w-4" aria-hidden /> Запази в черновата</Button>
        <span className="text-sm text-muted">Посетителите виждат промените след „Публикувай“.</span>
      </div>
    </form>
  );
}

export function SectionForm({ id, type, title, data }: { id: string; type: string; title: string; data: string }) {
  const def = sectionDef(type);
  const parsed = parseSectionData(data);
  const [s, action, pending] = useActionState<FormState, FormData>(saveSectionAction, {});
  if (!def) return null;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="sectionId" value={id} />
      <Status s={s} />
      <Field label="Заглавие на секцията">{(p) => <Input {...p} name="title" defaultValue={title} maxLength={160} />}</Field>
      {def.fields.map((f) => (
        <Field key={f.name} label={f.label} hint={f.kind === "faq" ? "Въпрос на първия ред, отговор отдолу. Празен ред между двойките." : f.hint}>
          {(p) => f.kind === "text" ? <Input {...p} name={f.name} defaultValue={fieldToText(f, parsed)} maxLength={f.max} /> : <Textarea {...p} name={f.name} defaultValue={fieldToText(f, parsed)} rows={f.kind === "textarea" ? 4 : 5} />}
        </Field>
      ))}
      {def.auto && <p className="text-sm text-muted">{def.description}</p>}
      <Button type="submit" size="sm" variant="outline" loading={pending}><Save className="h-4 w-4" aria-hidden /> Запази секцията в черновата</Button>
    </form>
  );
}
