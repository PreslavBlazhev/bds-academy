"use client";

import { useActionState, useState, useTransition } from "react";
import QRCode from "qrcode";
import {
  changePasswordAction, deactivateAccountAction, mfaBeginAction, mfaConfirmAction, mfaDisableAction, requestDeletionAction,
  requestEmailChangeAction, resendVerificationAction, savePreferencesAction, updateProfileAction, type MfaConfirmState,
} from "@/features/account/actions";
import type { FormState } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";
import { PasswordInput } from "@/components/auth/password-input";

function Status({ s }: { s: FormState }) {
  if (s.error) return <Alert tone="error">{s.error}</Alert>;
  if (s.ok && s.message) return <Alert tone="success">{s.message}</Alert>;
  return null;
}

export function ResendVerification() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (msg) return <span className="font-semibold">{msg}</span>;
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => { const r = await resendVerificationAction(); setMsg(r.message ?? r.error ?? ""); })} className="font-semibold underline">
      {pending ? "Изпращане…" : "Изпрати отново"}
    </button>
  );
}

export function ProfileForm({ firstName, lastName }: { firstName: string; lastName: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(updateProfileAction, {});
  return (
    <form action={action} className="space-y-4">
      <Status s={s} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Име" error={s.fieldErrors?.firstName}>{(p) => <Input {...p} name="firstName" defaultValue={firstName} maxLength={60} autoComplete="given-name" required />}</Field>
        <Field label="Фамилия" error={s.fieldErrors?.lastName}>{(p) => <Input {...p} name="lastName" defaultValue={lastName} maxLength={60} autoComplete="family-name" required />}</Field>
      </div>
      <Button type="submit" loading={pending}>Запази</Button>
    </form>
  );
}

export function EmailChangeForm({ pendingEmail }: { pendingEmail: string | null }) {
  const [s, action, pending] = useActionState<FormState, FormData>(requestEmailChangeAction, {});
  return (
    <form action={action} className="space-y-4">
      <Status s={s} />
      {pendingEmail && !s.ok && <Alert tone="info">Очаква потвърждение: {pendingEmail}</Alert>}
      <Field label="Нов имейл" error={s.fieldErrors?.newEmail}>{(p) => <Input {...p} name="newEmail" type="email" maxLength={254} autoComplete="email" required />}</Field>
      <Field label="Текуща парола" error={s.fieldErrors?.password}>{(p) => <PasswordInput {...p} name="password" autoComplete="current-password" required />}</Field>
      <Button type="submit" variant="secondary" loading={pending}>Смени имейла</Button>
    </form>
  );
}

export function PasswordForm() {
  const [s, action, pending] = useActionState<FormState, FormData>(changePasswordAction, {});
  return (
    <form action={action} className="space-y-4">
      <Status s={s} />
      <Field label="Текуща парола" error={s.fieldErrors?.currentPassword}>{(p) => <PasswordInput {...p} name="currentPassword" autoComplete="current-password" required />}</Field>
      <Field label="Нова парола" error={s.fieldErrors?.password} hint="Поне 10 символа.">{(p) => <PasswordInput {...p} name="password" autoComplete="new-password" required maxLength={128} />}</Field>
      <Field label="Повторете новата парола" error={s.fieldErrors?.confirmPassword}>{(p) => <PasswordInput {...p} name="confirmPassword" autoComplete="new-password" required maxLength={128} />}</Field>
      <Button type="submit" loading={pending}>Смени паролата</Button>
    </form>
  );
}

export function MfaSetup({ enabled, account }: { enabled: boolean; account: string }) {
  const [secret, setSecret] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [starting, start] = useTransition();
  const [s, confirm, confirming] = useActionState<MfaConfirmState, FormData>(mfaConfirmAction, {});
  const [d, disable, disabling] = useActionState<FormState, FormData>(mfaDisableAction, {});

  if (s.recoveryCodes) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Двуфакторната защита е включена">Запазете резервните кодове на сигурно място. Всеки код работи само веднъж. Няма да ги покажем отново.</Alert>
        <ul className="grid grid-cols-2 gap-2 rounded-[var(--radius-control)] bg-surface p-4 font-mono text-[15px] tabular">{s.recoveryCodes.map((c) => <li key={c}>{c}</li>)}</ul>
        <Button type="button" variant="outline" onClick={() => navigator.clipboard?.writeText(s.recoveryCodes!.join("\n"))}>Копирай кодовете</Button>
      </div>
    );
  }
  if (enabled && !d.ok) {
    return (
      <form action={disable} className="space-y-4">
        <p className="text-[15px] text-success">Включена. При вход ще се изисква код от приложението.</p>
        <Status s={d} />
        <details className="rounded-[var(--radius-control)] border border-line p-4">
          <summary className="cursor-pointer text-sm font-semibold text-body">Изключване на двуфакторната защита</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Парола" error={d.fieldErrors?.password}>{(p) => <PasswordInput {...p} name="password" autoComplete="current-password" required />}</Field>
            <Field label="Код от приложението" error={d.fieldErrors?.code}>{(p) => <Input {...p} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required />}</Field>
          </div>
          <Button type="submit" variant="danger" className="mt-4" loading={disabling}>Изключи</Button>
        </details>
      </form>
    );
  }
  if (!secret) {
    return (
      <div className="space-y-3">
        <p className="text-[15px] text-body">Добавете втори слой защита с приложение като Google Authenticator, Microsoft Authenticator или 1Password.</p>
        {err && <Alert tone="error">{err}</Alert>}
        <Button
          type="button"
          loading={starting}
          onClick={() =>
            start(async () => {
              const r = await mfaBeginAction();
              if (r.error || !r.secret) return setErr(r.error ?? "Грешка");
              setSecret(r.secret);
              const url = `otpauth://totp/${encodeURIComponent(`BDS Academy:${account}`)}?secret=${r.secret}&issuer=${encodeURIComponent("BDS Academy")}&algorithm=SHA1&digits=6&period=30`;
              setQr(await QRCode.toDataURL(url, { margin: 1, width: 200, color: { dark: "#0F172A", light: "#FFFFFF" } }));
            })
          }
        >
          Включи двуфакторна защита
        </Button>
      </div>
    );
  }
  return (
    <form action={confirm} className="space-y-4">
      <ol className="list-decimal space-y-2 pl-5 text-[15px] text-body">
        <li>Сканирайте QR кода с приложението за удостоверяване.</li>
        <li>Въведете 6-цифрения код, който приложението показва.</li>
      </ol>
      <div className="flex flex-wrap items-center gap-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qr && <img src={qr} alt="QR код за приложението за удостоверяване" width={200} height={200} className="rounded-lg border border-line" />}
        <div className="text-sm text-muted">
          <p>Не можете да сканирате? Въведете ключа ръчно:</p>
          <p className="mt-1 break-all font-mono text-[15px] text-ink">{secret.replace(/(.{4})/g, "$1 ").trim()}</p>
        </div>
      </div>
      <Status s={s} />
      <Field label="Код от приложението" error={s.fieldErrors?.code}>{(p) => <Input {...p} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required className="max-w-48 tracking-[0.25em] tabular" />}</Field>
      <Button type="submit" loading={confirming}>Потвърди и включи</Button>
    </form>
  );
}

export function PreferencesForm({ prefs }: { prefs: { emailNotifications: boolean; courseReminders: boolean; marketingEmails: boolean; autoplayNextLesson: boolean } }) {
  const [s, action, pending] = useActionState<FormState, FormData>(savePreferencesAction, {});
  return (
    <form action={action} className="space-y-4">
      <Status s={s} />
      <Checkbox name="emailNotifications" defaultChecked={prefs.emailNotifications} label="Имейли за важни събития по профила и курсовете" />
      <Checkbox name="courseReminders" defaultChecked={prefs.courseReminders} label="Напомняния за недовършени курсове и изтичащ достъп" />
      <Checkbox name="marketingEmails" defaultChecked={prefs.marketingEmails} label="Новини, нови курсове и специални предложения" />
      <Checkbox name="autoplayNextLesson" defaultChecked={prefs.autoplayNextLesson} label="Автоматично към следващия урок" />
      <Button type="submit" loading={pending}>Запази настройките</Button>
    </form>
  );
}

export function DeletionForms() {
  const [s, del, deleting] = useActionState<FormState, FormData>(requestDeletionAction, {});
  const [d, deact, deactivating] = useActionState<FormState, FormData>(deactivateAccountAction, {});
  return (
    <div className="space-y-8">
      <form action={deact} className="space-y-4">
        <h3 className="font-semibold text-ink">Деактивиране на профила</h3>
        <p className="text-sm text-muted">Профилът се изключва и всички сесии се прекратяват. Данните се пазят и профилът може да бъде възстановен от поддръжката.</p>
        <Status s={d} />
        <Field label="Парола за потвърждение" error={d.fieldErrors?.password}>{(p) => <PasswordInput {...p} name="password" autoComplete="current-password" required />}</Field>
        <Button type="submit" variant="outline" loading={deactivating}>Деактивирай профила</Button>
      </form>
      <form action={del} className="space-y-4 border-t border-line pt-8">
        <h3 className="font-semibold text-ink">Заявка за изтриване на данните</h3>
        <p className="text-sm text-muted">Изпращаме заявката към администратора. Данни, които законът изисква да пазим (напр. за плащания), се запазват за законовия срок.</p>
        <Status s={s} />
        <Field label="Причина (по желание)">{(p) => <Textarea {...p} name="reason" rows={3} maxLength={1000} />}</Field>
        <Field label="Парола за потвърждение" error={s.fieldErrors?.password}>{(p) => <PasswordInput {...p} name="password" autoComplete="current-password" required />}</Field>
        <Button type="submit" variant="danger" loading={deleting}>Изпрати заявка за изтриване</Button>
      </form>
    </div>
  );
}
