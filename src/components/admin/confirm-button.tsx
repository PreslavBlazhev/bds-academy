"use client";

import { useState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";

/** Бутон за опасни действия: изисква второ натискане (без browser confirm диалог). */
export function ConfirmButton({ message, children, ...props }: ComponentProps<typeof Button> & { message: string }) {
  const [armed, setArmed] = useState(false);
  if (!armed) return <Button type="button" {...props} onClick={() => setArmed(true)}>{children}</Button>;
  return (
    <div role="alertdialog" aria-label="Потвърждение" className="flex flex-wrap items-center gap-3 rounded-[var(--radius-control)] border border-red-200 bg-danger-tint p-3">
      <p className="text-sm text-danger">{message}</p>
      <Button type="submit" {...props} autoFocus>Потвърди</Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setArmed(false)}>Отказ</Button>
    </div>
  );
}
