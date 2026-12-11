"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction, forgotPasswordAction, resetPasswordAction, mfaVerifyAction } from "@/features/auth/actions";
import type { FormState } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";
import { PasswordInput } from "@/components/auth/password-input";

export function LoginForm({ returnTo, notice }: { returnTo: string; notice?: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      {notice && <Alert tone="success">{notice}</Alert>}
      {s.error && <Alert tone="error">{s.error}</Alert>}
      <input type="hidden" name="returnTo" value={returnTo} />
      <Field label="Имейл" error={s.fieldErrors?.email}>
        {(p) => <Input {...p} name="email" type="email" autoComplete="email" required defaultValue={s.values?.email} autoFocus />}
      </Field>
      <Field label="Парола" error={s.fieldErrors?.password}>
        {(p) => <PasswordInput {...p} name="password" autoComplete="current-password" required />}
      </Field>
      <div className="flex items-center justify-between gap-4">
        <Checkbox name="rememberMe" label="Запомни ме" defaultChecked />
        <Link href="/forgot-password" className="text-sm font-semibold text-brand-hover hover:underline">Забравена парола?</Link>
      </div>
      <Button type="submit" size="lg" className="w-full" loading={pending}>Вход</Button>
      <p className="text-center text-[15px] text-muted">
        Нямате профил? <Link href={`/register${returnTo !== "/dashboard" ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`} className="font-semibold text-brand-hover hover:underline">Регистрирайте се</Link>
      </p>
    </form>
  );
}

export function RegisterForm({ returnTo }: { returnTo: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(registerAction, {});
  const fe = s.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      {s.error && <Alert tone="error">{s.error} <Link href="/login" className="font-semibold underline">Вход</Link></Alert>}
      <input type="hidden" name="returnTo" value={returnTo} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Име" error={fe.firstName} required>
          {(p) => <Input {...p} name="firstName" autoComplete="given-name" required maxLength={60} defaultValue={s.values?.firstName} />}
        </Field>
        <Field label="Фамилия" error={fe.lastName} required>
          {(p) => <Input {...p} name="lastName" autoComplete="family-name" required maxLength={60} defaultValue={s.values?.lastName} />}
        </Field>
      </div>
      <Field label="Имейл" error={fe.email} required>
        {(p) => <Input {...p} name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={s.values?.email} />}
      </Field>
      <Field label="Парола" error={fe.password} hint="Поне 10 символа. Препоръчваме фраза от няколко думи." required>
        {(p) => <PasswordInput {...p} name="password" autoComplete="new-password" required minLength={10} maxLength={128} />}
      </Field>
      <Field label="Повторете паролата" error={fe.confirmPassword} required>
        {(p) => <PasswordInput {...p} name="confirmPassword" autoComplete="new-password" required maxLength={128} />}
      </Field>
      <div className="space-y-3">
        <Checkbox
          name="acceptTerms"
          required
          aria-invalid={fe.acceptTerms ? true : undefined}
          label={<>Приемам <Link href="/terms" target="_blank" className="font-semibold text-brand-hover underline">общите условия</Link> и <Link href="/privacy" target="_blank" className="font-semibold text-brand-hover underline">политиката за поверителност</Link>.</>}
        />
        {fe.acceptTerms && <p role="alert" className="text-sm text-danger">{fe.acceptTerms}</p>}
        <Checkbox name="marketing" label="Искам да получавам имейли за нови курсове и полезни материали (по желание)." />
      </div>
      <Button type="submit" size="lg" className="w-full" loading={pending}>Създай профил</Button>
      <p className="text-center text-[15px] text-muted">
        Вече имате профил? <Link href={`/login${returnTo !== "/dashboard" ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`} className="font-semibold text-brand-hover hover:underline">Вход</Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [s, action, pending] = useActionState<FormState, FormData>(forgotPasswordAction, {});
  if (s.ok) return <Alert tone="success" title="Проверете пощата си">{s.message}</Alert>;
  return (
    <form action={action} className="space-y-5" noValidate>
      <Field label="Имейл" error={s.fieldErrors?.email}>
        {(p) => <Input {...p} name="email" type="email" autoComplete="email" required defaultValue={s.values?.email} autoFocus />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending}>Изпрати връзка</Button>
      <p className="text-center text-[15px]"><Link href="/login" className="font-semibold text-brand-hover hover:underline">Обратно към вход</Link></p>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      {s.error && <Alert tone="error">{s.error} <Link href="/forgot-password" className="font-semibold underline">Нова връзка</Link></Alert>}
      <input type="hidden" name="token" value={token} />
      <Field label="Нова парола" error={s.fieldErrors?.password} hint="Поне 10 символа.">
        {(p) => <PasswordInput {...p} name="password" autoComplete="new-password" required maxLength={128} />}
      </Field>
      <Field label="Повторете паролата" error={s.fieldErrors?.confirmPassword}>
        {(p) => <PasswordInput {...p} name="confirmPassword" autoComplete="new-password" required maxLength={128} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending}>Запази новата парола</Button>
    </form>
  );
}

export function MfaForm({ returnTo }: { returnTo: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(mfaVerifyAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      {s.error && <Alert tone="error">{s.error}</Alert>}
      <input type="hidden" name="returnTo" value={returnTo} />
      <Field label="Код за потвърждение" hint="6-цифрен код от приложението или резервен код (XXXXX-XXXXX).">
        {(p) => <Input {...p} name="code" inputMode="text" autoComplete="one-time-code" required maxLength={12} autoFocus className="h-12 text-center text-lg tracking-[0.3em] tabular" />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={pending}>Потвърди</Button>
    </form>
  );
}
