import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { ListRow } from "@/components/content/blocks";
import { Container, EmptyState, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";

export const metadata = { title: "Ресурси", description: "Безплатни материали, шаблони и наръчници.", alternates: { canonical: "/resources" } };

export default async function Resources() {
  const list = await db.resource.findMany({ where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <PageHeader title="Ресурси" description="Безплатни материали, шаблони и наръчници, които можете да използвате веднага.">
        <Breadcrumbs items={[{ label: "Ресурси" }]} />
      </PageHeader>
      <Container className="py-10 sm:py-14">
        {list.length === 0 ? <EmptyState title="Все още няма публикувани ресурси" /> : (
          <ul className="max-w-4xl divide-y divide-line">{list.map((r) => <ListRow key={r.id} href={`/resources/${r.slug}`} title={r.title} meta={r.isDemo ? "Демо материал" : r.mediaId ? "Файл за изтегляне" : r.externalUrl ? "Външна връзка" : "Статия"}>{r.summary}</ListRow>)}</ul>
        )}
      </Container>
    </>
  );
}
