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
          <p className="px-3 text-xs font-semibold uppercase tracking-[0.06em] text-muted">{g.title}</p>
          <ul className="mt-1.5 space-y-0.5">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} aria-current={isActive(i.href) ? "page" : undefined} className={cn("block rounded-lg px-3 py-1.5 text-[14px] transition-colors", isActive(i.href) ? "bg-tint font-semibold text-brand-deep" : "text-body hover:bg-white hover:text-ink")}>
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
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-line bg-white px-3 text-sm font-semibold lg:hidden" aria-expanded={open}>
        <Menu className="h-4 w-4" aria-hidden /> Меню
      </button>
      <aside className="hidden w-60 shrink-0 border-r border-line bg-surface lg:block">
        <div className="sticky top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto px-3 py-6">{nav}</div>
      </aside>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Администрация" className="fixed inset-0 z-50 lg:hidden" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          <button type="button" className="absolute inset-0 bg-ink/30" aria-label="Затвори" tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="animate-rise relative h-full w-72 overflow-y-auto bg-surface px-3 py-4 shadow-lift">
            <div className="mb-2 flex justify-end"><button type="button" autoFocus onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-lg hover:bg-white" aria-label="Затвори менюто"><X className="h-5 w-5" aria-hidden /></button></div>
            {nav}
          </div>
        </div>
      )}
    </>
  );
}
