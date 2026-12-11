"use client";

import { useActionState } from "react";
import { subscribeAction } from "@/features/marketing/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import type { FormState } from "@/lib/validation/auth";

export function NewsletterForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(subscribeAction, {});
  if (state.ok) return <p className="text-sm text-success" role="status">{state.message}</p>;
  return (
    <form action={action} className="space-y-2">
      <label htmlFor="nl-email" className="text-sm font-semibold text-ink">Нови курсове и полезни материали</label>
      <div className="flex gap-2">
        <Input id="nl-email" name="email" type="email" required autoComplete="email" placeholder="Вашият имейл" className="h-10" aria-invalid={!!state.error || undefined} />
        <Button type="submit" size="sm" className="h-10" loading={pending}>Абонирай ме</Button>
      </div>
      <label className="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" name="consent" required className="mt-0.5 h-3.5 w-3.5 accent-[var(--color-brand)]" />
        Съгласен/на съм да получавам имейли. Мога да се отпиша по всяко време.
      </label>
      {state.error && <p className="text-sm text-danger" role="alert">{state.error}</p>}
    </form>
  );
}
