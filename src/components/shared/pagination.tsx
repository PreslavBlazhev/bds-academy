import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export function Pagination({ page, pageCount, href }: { page: number; pageCount: number; href: (p: number) => string }) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  const item = "grid h-10 min-w-10 place-items-center rounded-lg border px-3 text-sm font-semibold tabular transition-colors";
  return (
    <nav aria-label="Страници" className="mt-10 flex items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cn(item, "border-line bg-white hover:border-brand")} aria-label="Предишна страница"><ChevronLeft className="h-4 w-4" aria-hidden /></Link>
      ) : null}
      {pages.map((p, i) => (
        <span key={p} className="contents">
          {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-muted">…</span>}
          <Link href={href(p)} aria-current={p === page ? "page" : undefined} className={cn(item, p === page ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand")}>
            {p}
          </Link>
        </span>
      ))}
      {page < pageCount ? (
        <Link href={href(page + 1)} className={cn(item, "border-line bg-white hover:border-brand")} aria-label="Следваща страница"><ChevronRight className="h-4 w-4" aria-hidden /></Link>
      ) : null}
    </nav>
  );
}
