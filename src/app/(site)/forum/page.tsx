import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { LinkButton } from "@/components/ui/button";
import { Alert, Container, PageHeader } from "@/components/ui/misc";
import { getCategoriesWithCounts } from "@/services/catalog";

export const metadata = { title: "Форум", robots: { index: false } };

/** Форумът е планиран модул. Страницата честно казва това и насочва към работещите канали. */
export default async function Forum() {
  const cats = (await getCategoriesWithCounts()).filter((c) => c.courseCount > 0);
  return (
    <>
      <PageHeader title="Форум" description="Място за въпроси и обмяна на опит между курсистите.">
        <Breadcrumbs items={[{ href: "/community", label: "Общност" }, { label: "Форум" }]} />
      </PageHeader>
      <Container className="max-w-3xl space-y-10 py-12 sm:py-16">
        <Alert tone="info" title="Дискусиите все още не са отворени">Форумът ще бъде отворен, когато в академията има достатъчно активни курсисти, за да има кой да отговаря. Дотогава въпросите по курсовете изпращайте чрез формата за контакт — отговаряме лично.</Alert>
        <section aria-labelledby="topics">
          <h2 id="topics" className="text-xl font-bold">Планирани теми</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {cats.map((c) => <li key={c.id}><Link href={`/forum/${c.slug}`} className="flex justify-between py-3.5 text-[16px] text-ink hover:text-brand-hover"><span className="font-semibold">{c.name}</span><span className="text-sm text-muted">Предстои</span></Link></li>)}
          </ul>
        </section>
        <div className="flex flex-wrap gap-3"><LinkButton href="/contact">Задайте въпрос</LinkButton><LinkButton href="/community" variant="outline">За общността</LinkButton></div>
      </Container>
    </>
  );
}
