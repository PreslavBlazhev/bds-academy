import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  const all = [...items];
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((i, idx) => ({ "@type": "ListItem", position: idx + 1, name: i.label, ...(i.href ? { item: base + i.href } : {}) })),
  };
  return (
    <nav aria-label="Навигационна пътека">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted">
        {all.map((i, idx) => (
          <li key={idx} className="flex min-w-0 items-center gap-1">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            {i.href && idx < all.length - 1 ? (
              <Link href={i.href} className="hover:text-brand-hover hover:underline">{i.label}</Link>
            ) : (
              <span aria-current="page" className="max-w-[16rem] truncate text-body sm:max-w-md">{i.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
