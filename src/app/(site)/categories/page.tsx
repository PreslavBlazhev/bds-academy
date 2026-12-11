import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { CategoryIcon } from "@/components/shared/category-icon";
import { Container, EmptyState, PageHeader } from "@/components/ui/misc";
import { getCategoriesWithCounts } from "@/services/catalog";
import { plural } from "@/lib/format";

export const metadata = { title: "Направления", description: "Курсове по тематики.", alternates: { canonical: "/categories" } };

export default async function Categories() {
  const cats = (await getCategoriesWithCounts());
  return (
    <>
      <PageHeader title="Направления" description="Изберете тематика, за да видите обученията в нея.">
        <Breadcrumbs items={[{ label: "Направления" }]} />
      </PageHeader>
      <Container className="py-12 sm:py-16">
        {cats.length === 0 ? <EmptyState title="Все още няма направления" /> : (
          <ul className="grid gap-x-10 gap-y-2 md:grid-cols-2">
            {cats.map((c) => (
              <li key={c.id}>
                <Link href={`/categories/${c.slug}`} className="group flex items-start gap-4 border-b border-line py-5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-tint text-brand"><CategoryIcon name={c.icon} className="h-5 w-5" /></span>
                  <span className="min-w-0">
                    <span className="block text-lg font-bold text-ink group-hover:text-brand-hover">{c.name}</span>
                    {c.description && <span className="mt-0.5 block text-[15px] text-body">{c.description}</span>}
                    <span className="mt-1 block text-sm text-muted">{c.courseCount ? plural(c.courseCount, "обучение", "обучения") : "Очаквайте скоро"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}
