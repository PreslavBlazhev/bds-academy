"use client";

import { useActionState } from "react";
import { applyCouponAction } from "@/features/cart/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

export function CouponForm({ current }: { current: string | null }) {
  const [s, action, pending] = useActionState(applyCouponAction, {});
  return (
    <form action={action} className="space-y-2">
      <label htmlFor="coupon" className="text-sm font-semibold text-ink">Промокод</label>
      <div className="flex gap-2">
        <Input id="coupon" name="code" defaultValue={current ?? ""} maxLength={40} autoComplete="off" className="h-10 uppercase" aria-invalid={!!s.error || undefined} aria-describedby="coupon-msg" />
        <Button type="submit" variant="outline" size="sm" className="h-10" loading={pending}>Приложи</Button>
      </div>
      <p id="coupon-msg" role={s.error ? "alert" : "status"} className={s.error ? "text-sm text-danger" : "text-sm text-success"}>{s.error ?? s.message}</p>
    </form>
  );
}
