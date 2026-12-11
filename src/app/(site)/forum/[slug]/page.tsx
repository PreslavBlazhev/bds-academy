import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { LinkButton } from "@/components/ui/button";
import { Alert, Container, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";

export const metadata = { title: "Форум", robots: { index: false } };

export default async function ForumTopic({ params }: { params: Promise<{ slug: string }> }) {
  const c = await db.category.findFirst({ where: { slug: (await params).slug, isVisible: true } });
  if (!c) notFound();
  return (
    <>
      <PageHeader title={`Форум: ${c.name}`}>
        <Breadcrumbs items={[{ href: "/forum", label: "Форум" }, { label: c.name }]} />
      </PageHeader>
      <Container className="max-w-3xl space-y-6 py-12 sm:py-16">
        <Alert tone="info">Темата ще бъде отворена заедно с форума. Междувременно разгледайте курсовете в направлението или ни пишете.</Alert>
        <div className="flex flex-wrap gap-3"><LinkButton href={`/categories/${c.slug}`}>Курсове: {c.name}</LinkButton><LinkButton href="/contact" variant="outline">Задайте въпрос</LinkButton></div>
      </Container>
    </>
  );
}
