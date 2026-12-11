"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { AdminNavGroup } from "@/components/admin/admin-nav-config";

export function AdminSidebar({ groups }: { groups: AdminNavGroup[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [seenPath, setSeenPath] = useState(path);
  if (seenPath !== path) { setSeenPath(path); setOpen(false); }
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  const nav = (
    <nav aria-label="Администрация" className="space-y-6">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="px-3 text-[11px] font-bold uppercase tracking-[0.1em] text-navy/70">{g.title}</p>
          <ul className="mt-1.5 space-y-0.5">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} aria-current={isActive(i.href) ? "page" : undefined} className={cn("block rounded-md border-l-[3px] px-3 py-1.5 text-[14px] transition-colors", isActive(i.href) ? "border-brand bg-tint font-bold text-navy" : "border-transparent text-body hover:bg-surface hover:text-ink")}>
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-white/40 px-3 text-sm font-semibold text-white hover:bg-white/10 lg:hidden" aria-expanded={open}>
        <Menu className="h-4 w-4" aria-hidden /> Меню
      </button>
      <aside className="hidden w-60 shrink-0 border-r border-line-strong bg-white shadow-[2px_0_10px_-6px_rgb(22_52_87/0.15)] lg:block">
        <div className="sticky top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto px-3 py-6">{nav}</div>
      </aside>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Администрация" className="fixed inset-0 z-50 lg:hidden" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          <button type="button" className="absolute inset-0 bg-ink/30" aria-label="Затвори" tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="animate-rise relative h-full w-72 overflow-y-auto bg-white px-3 py-4 text-body shadow-lift">
            <div className="mb-2 flex justify-end"><button type="button" autoFocus onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-lg hover:bg-surface" aria-label="Затвори менюто"><X className="h-5 w-5" aria-hidden /></button></div>
            {nav}
          </div>
        </div>
      )}
    </>
  );
}
