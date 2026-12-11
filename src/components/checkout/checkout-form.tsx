"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Lock } from "lucide-react";
import { checkoutAction, type CheckoutState } from "@/features/checkout/actions";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";

type Provider = { id: string; label: string };

export function CheckoutForm({ idempotencyKey, providers, isFree, requireBilling, totalLabel }: { idempotencyKey: string; providers: Provider[]; isFree: boolean; requireBilling: boolean; totalLabel: string }) {
  const [s, action, pending] = useActionState<CheckoutState, FormData>(checkoutAction, {});
  const [billingType, setBillingType] = useState<"person" | "company">(requireBilling ? "company" : "person");
  const noProviders = !isFree && providers.length === 0;
  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      {s.error && <Alert tone="error">{s.error}</Alert>}

      <fieldset className="space-y-4">
        <legend className="text-lg font-bold text-ink">Фактуриране</legend>
        <div className="flex gap-6 text-[15px]">
          <label className="flex items-center gap-2"><input type="radio" name="billingType" value="person" checked={billingType === "person"} onChange={() => setBillingType("person")} className="h-4 w-4 accent-[var(--color-brand)]" /> Физическо лице</label>
          <label className="flex items-center gap-2"><input type="radio" name="billingType" value="company" checked={billingType === "company"} onChange={() => setBillingType("company")} className="h-4 w-4 accent-[var(--color-brand)]" /> Фирма</label>
        </div>
        {billingType === "company" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Име на фирмата" error={s.fieldErrors?.companyName} required className="sm:col-span-2">{(p) => <Input {...p} name="companyName" maxLength={160} autoComplete="organization" />}</Field>
            <Field label="ЕИК">{(p) => <Input {...p} name="companyId" maxLength={20} inputMode="numeric" />}</Field>
            <Field label="ДДС номер (по избор)">{(p) => <Input {...p} name="vatNumber" maxLength={20} />}</Field>
            <Field label="Адрес" className="sm:col-span-2">{(p) => <Input {...p} name="address" maxLength={200} autoComplete="street-address" />}</Field>
            <Field label="Град">{(p) => <Input {...p} name="city" maxLength={80} autoComplete="address-level2" />}</Field>
          </div>
        )}
      </fieldset>

      {!isFree && (
        <fieldset className="space-y-3">
          <legend className="text-lg font-bold text-ink">Метод на плащане</legend>
          {noProviders ? (
            <Alert tone="warning" title="Онлайн плащанията все още не са активирани">Свържете се с нас, за да завършите покупката.</Alert>
          ) : (
            providers.map((p, i) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border border-line p-4 has-[:checked]:border-brand has-[:checked]:bg-tint">
                <input type="radio" name="provider" value={p.id} defaultChecked={i === 0} className="h-4 w-4 accent-[var(--color-brand)]" />
                <span className="font-semibold text-ink">{p.label}</span>
                {p.id === "mock" && <span className="ml-auto rounded-full bg-warning-tint px-2 py-0.5 text-xs font-semibold text-warning">Без реално таксуване</span>}
              </label>
            ))
          )}
        </fieldset>
      )}

      <div className="space-y-2">
        <Checkbox
          name="acceptTerms"
          label={<>Прочетох и приемам <Link href="/terms" target="_blank" className="font-semibold text-brand-hover underline">общите условия</Link> и <Link href="/refund-policy" target="_blank" className="font-semibold text-brand-hover underline">политиката за възстановяване</Link>. Разбирам, че достъпът до цифровото съдържание започва веднага след плащането.</>}
        />
        {s.fieldErrors?.acceptTerms && <p role="alert" className="text-sm text-danger">{s.fieldErrors.acceptTerms}</p>}
      </div>

      <Button type="submit" size="lg" className="w-full" loading={pending} disabled={noProviders}>
        <Lock className="h-4 w-4" aria-hidden />
        {isFree ? "Потвърди записването" : `Плати ${totalLabel}`}
      </Button>
      <p className="text-center text-xs text-muted">Данни за банкови карти не се съхраняват в платформата.</p>
    </form>
  );
}
