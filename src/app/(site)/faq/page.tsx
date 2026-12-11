import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { FaqList } from "@/components/shared/faq-list";
import { Container, EmptyState, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";

export const metadata = { title: "Въпроси и отговори", description: "Отговори на често задавани въпроси за курсовете, плащането и достъпа.", alternates: { canonical: "/faq" } };
const GROUPS: Record<string, string> = { general: "Общи въпроси", courses: "Курсове и обучение", payments: "Плащане и достъп", certificates: "Сертификати", account: "Профил и сигурност" };

export default async function Faq() {
  const faqs = await db.fAQ.findMany({ where: { isVisible: true }, orderBy: [{ group: "asc" }, { sortOrder: "asc" }] });
  const groups = new Map<string, typeof faqs>();
  for (const f of faqs) groups.set(f.group, [...(groups.get(f.group) ?? []), f]);
  const ordered = [...groups].sort(([a], [b]) => Object.keys(GROUPS).indexOf(a) - Object.keys(GROUPS).indexOf(b));
  const jsonLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageHeader title="Въпроси и отговори" description="Не намирате отговор? Пишете ни от страницата за контакти.">
        <Breadcrumbs items={[{ label: "Въпроси и отговори" }]} />
      </PageHeader>
      <Container className="grid gap-12 py-12 sm:py-16 lg:grid-cols-[14rem_minmax(0,1fr)]">
        {faqs.length === 0 ? <EmptyState title="Все още няма въпроси" className="lg:col-span-2" /> : (
          <>
            <nav aria-label="Теми" className="hidden lg:block"><ul className="sticky top-24 space-y-2 text-[15px]">{ordered.map(([g]) => <li key={g}><a href={`#g-${g}`} className="text-body hover:text-brand-hover">{GROUPS[g] ?? g}</a></li>)}</ul></nav>
            <div className="max-w-3xl space-y-12">
              {ordered.map(([g, list]) => (
                <section key={g} id={`g-${g}`} aria-labelledby={`h-${g}`} className="scroll-mt-24">
                  <h2 id={`h-${g}`} className="mb-4 text-xl font-bold">{GROUPS[g] ?? g}</h2>
                  <FaqList items={list} />
                </section>
              ))}
              <p className="text-body">Имате друг въпрос? <Link href="/contact" className="font-semibold text-brand-hover hover:underline">Свържете се с нас</Link>.</p>
            </div>
          </>
        )}
      </Container>
    </>
  );
}
