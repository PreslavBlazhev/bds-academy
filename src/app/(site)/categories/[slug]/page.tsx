import { notFound } from "next/navigation";
import { CatalogView } from "@/components/courses/catalog-view";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const load = async (slug: string) => db.category.findFirst({ where: { slug, isVisible: true } });

export async function generateMetadata({ params }: Props) {
  const c = await load((await params).slug);
  return c ? { title: `${c.name} — курсове`, description: c.description ?? undefined, alternates: { canonical: `/categories/${c.slug}` } } : { title: "Не е намерено" };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const c = await load((await params).slug);
  if (!c) notFound();
  return (
    <>
      <PageHeader title={c.name} description={c.description ?? undefined}>
        <Breadcrumbs items={[{ href: "/categories", label: "Направления" }, { label: c.name }]} />
      </PageHeader>
      <CatalogView searchParams={await searchParams} basePath={`/categories/${c.slug}`} forced={{ category: c.slug }} hideCategory />
    </>
  );
}
