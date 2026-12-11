import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/misc";

export function AdminHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 border-b border-line-strong pb-5">
      {back && <Link href={back.href} className="text-sm font-medium text-brand-hover hover:underline">← {back.label}</Link>}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-navy sm:text-[1.75rem]">{title}</h1>
          {description && <p className="mt-1 text-[15px] text-body">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-[var(--radius-card)] border border-line-strong bg-white shadow-[var(--shadow-soft)]", className)}>
      <table className="w-full min-w-[40rem] text-left text-[14px]">{children}</table>
    </div>
  );
}
export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return <th scope="col" className={cn("border-b-2 border-line-strong bg-tint px-4 py-3 text-xs font-bold uppercase tracking-[0.06em] text-navy", className)}>{children}</th>;
}
export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("border-b border-line px-4 py-3 align-middle text-body", className)}>{children}</td>;
}

const STATUS: Record<string, { label: string; tone: "success" | "neutral" | "warning" | "danger" | "brand" }> = {
  PUBLISHED: { label: "Публикуван", tone: "success" }, DRAFT: { label: "Чернова", tone: "neutral" }, HIDDEN: { label: "Скрит", tone: "warning" }, ARCHIVED: { label: "Архивиран", tone: "danger" },
};
export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <form className="mb-4 flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border border-line-strong bg-white p-3" role="search">{children}</form>;
}

export function AdminPager({ page, pageCount, href }: { page: number; pageCount: number; href: (p: number) => string }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Страници" className="mt-4 flex items-center justify-between text-sm">
      <span className="text-muted">Страница {page} от {pageCount}</span>
      <div className="flex gap-2">
        {page > 1 && <Link href={href(page - 1)} className="rounded-lg border border-line-strong bg-white px-3 py-1.5 font-semibold hover:bg-tint">Предишна</Link>}
        {page < pageCount && <Link href={href(page + 1)} className="rounded-lg border border-line-strong bg-white px-3 py-1.5 font-semibold hover:bg-tint">Следваща</Link>}
      </div>
    </nav>
  );
}

export function KeyValue({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium text-ink">{v ?? "—"}</dd></div>
      ))}
    </dl>
  );
}
