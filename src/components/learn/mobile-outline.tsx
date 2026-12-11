"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ListTree, X } from "lucide-react";

export function MobileOutline({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) { setSeenPath(pathname); setOpen(false); }
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);
  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-white/40 px-3 text-sm font-semibold text-white hover:bg-white/10">
        <ListTree className="h-4 w-4" aria-hidden /> Уроци
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Съдържание на курса" className="fixed inset-0 z-50 flex">
          <button type="button" className="absolute inset-0 bg-ink/30" aria-label="Затвори" tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="animate-rise relative ml-auto h-full w-[min(22rem,90vw)] overflow-y-auto bg-white px-3 py-4 shadow-lift">
            <div className="mb-4 flex justify-end">
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-lg hover:bg-surface" aria-label="Затвори съдържанието"><X className="h-5 w-5" aria-hidden /></button>
            </div>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
