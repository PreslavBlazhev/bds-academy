"use client";

import Link from "next/link";
import { useActionState } from "react";
import { contactAction } from "@/features/marketing/actions";
import type { FormState } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FieldError, Input, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";

type Extra = { name: string; label: string; required?: boolean; defaultValue?: string; area?: boolean };

export function ContactForm({ kind = "CONTACT", extra = [], submitLabel = "Изпрати", showCompany = false, showPhone = true, subject = true }: { kind?: string; extra?: Extra[]; submitLabel?: string; showCompany?: boolean; showPhone?: boolean; subject?: boolean }) {
  const [s, action, pending] = useActionState<FormState, FormData>(contactAction, {});
  const fe = s.fieldErrors ?? {};
  if (s.ok) return <Alert tone="success" title="Изпратено">{s.message}</Alert>;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="kind" value={kind} />
      <div aria-hidden className="absolute -left-[9999px]"><label>Уебсайт<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {s.error && <div className="sm:col-span-2"><Alert tone="error">{s.error}</Alert></div>}
      <Field label="Име и фамилия" error={fe.name}>{(p) => <Input {...p} name="name" autoComplete="name" required maxLength={120} />}</Field>
      <Field label="Имейл" error={fe.email}>{(p) => <Input {...p} name="email" type="email" autoComplete="email" required maxLength={254} />}</Field>
      {showPhone && <Field label="Телефон (по желание)">{(p) => <Input {...p} name="phone" type="tel" autoComplete="tel" maxLength={40} />}</Field>}
      {showCompany && <Field label="Организация">{(p) => <Input {...p} name="company" autoComplete="organization" maxLength={160} />}</Field>}
      {subject && <Field label="Тема" className={showPhone && !showCompany ? "" : "sm:col-span-2"}>{(p) => <Input {...p} name="subject" maxLength={200} />}</Field>}
      {extra.map((x) => (
        <Field key={x.name} label={x.label} className={x.area ? "sm:col-span-2" : ""}>{(p) => x.area ? <Textarea {...p} name={x.name} rows={3} maxLength={300} defaultValue={x.defaultValue} /> : <Input {...p} name={x.name} maxLength={300} defaultValue={x.defaultValue} required={x.required} />}</Field>
      ))}
      <Field label="Съобщение" error={fe.message} className="sm:col-span-2">{(p) => <Textarea {...p} name="message" rows={6} required maxLength={5000} />}</Field>
      <div className="sm:col-span-2">
        <Checkbox name="privacy" label={<>Запознат(а) съм с <Link href="/privacy" className="font-semibold text-brand-hover underline">политиката за поверителност</Link>.</>} aria-invalid={!!fe.privacy} />
        <FieldError>{fe.privacy}</FieldError>
      </div>
      <div className="sm:col-span-2"><Button type="submit" loading={pending}>{submitLabel}</Button></div>
    </form>
  );
}
