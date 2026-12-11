import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { FaqList } from "@/components/shared/faq-list";
import { LinkButton } from "@/components/ui/button";
import { Container, DemoBadge, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { getCourseCards } from "@/services/catalog";
import { accessLabel, formatMoney, formatPrice } from "@/lib/format";

export const metadata = { title: "Цени", description: "Как се плащат курсовете: еднократно плащане, без абонамент.", alternates: { canonical: "/pricing" } };

export default async function Pricing() {
  const [courses, bundles, faqs] = await Promise.all([
    getCourseCards({}, 50, [{ priceCents: "asc" }]),
    db.bundle.findMany({ where: { status: "PUBLISHED" }, include: { courses: { include: { course: { select: { title: true, priceCents: true, status: true } } } } } }),
    db.fAQ.findMany({ where: { isVisible: true, group: "payments" }, orderBy: { sortOrder: "asc" } }),
  ]);
  const principles = [
    ["Еднократно плащане", "Плащате за конкретен курс. Няма абонамент и автоматично подновяване."],
    ["Ясен срок на достъп", "На страницата на всеки курс е посочено дали достъпът е неограничен или за определен период."],
    ["Цените са крайни", "Цените са в евро и включват всички такси. Промокодът се въвежда в количката."],
    ["Безплатен преглед", "Повечето курсове имат безплатни уроци, които можете да гледате преди покупка."],
  ];
  return (
    <>
      <PageHeader title="Цени" description="Плащате само за курсовете, които искате. Без абонамент.">
        <Breadcrumbs items={[{ label: "Цени" }]} />
      </PageHeader>
      <Container className="space-y-16 py-12 sm:py-16">
        <dl className="grid gap-x-12 gap-y-8 md:grid-cols-2">
          {principles.map(([t, d]) => <div key={t} className="border-t-2 border-brand pt-4"><dt className="text-lg font-bold text-ink">{t}</dt><dd className="mt-1 text-body">{d}</dd></div>)}
        </dl>
        <section aria-labelledby="list">
          <h2 id="list" className="mb-5 text-2xl font-bold">Цени на курсовете</h2>
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line">
            <table className="w-full text-left text-[15px]">
              <thead className="bg-surface text-sm text-muted"><tr><th className="px-5 py-3 font-semibold">Курс</th><th className="hidden px-5 py-3 font-semibold sm:table-cell">Достъп</th><th className="px-5 py-3 text-right font-semibold">Цена</th></tr></thead>
              <tbody className="divide-y divide-line">
                {courses.map((c) => (
                  <tr key={c.id}>
                    <td className="px-5 py-3.5"><Link href={`/courses/${c.slug}`} className="font-semibold text-ink hover:text-brand-hover hover:underline">{c.title}</Link>{c.isDemo && <DemoBadge className="ml-2" />}<span className="mt-0.5 block text-sm text-muted sm:hidden">{accessLabel(c)}</span></td>
                    <td className="hidden px-5 py-3.5 text-body sm:table-cell">{accessLabel(c)}</td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right tabular">{c.onSale && <span className="mr-2 text-muted line-through">{formatMoney(c.basePriceCents)}</span>}<span className="font-semibold text-ink">{formatPrice(c.priceCents, c.isFree)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {bundles.length > 0 && (
          <section aria-labelledby="bundles"><h2 id="bundles" className="mb-5 text-2xl font-bold">Пакети</h2>
            <ul className="grid gap-6 md:grid-cols-2">
              {bundles.map((b) => {
                const sum = b.courses.reduce((s, c) => s + c.course.priceCents, 0);
                return (
                  <li key={b.id} className="rounded-[var(--radius-card)] border border-line bg-white p-6">
                    <p className="text-lg font-bold">{b.title}</p>
                    <ul className="mt-3 space-y-1 text-[15px] text-body">{b.courses.map((c) => <li key={c.courseId}>{c.course.title}</li>)}</ul>
                    <p className="mt-4 text-2xl font-extrabold tabular">{formatMoney(b.priceCents)}{sum > b.priceCents && <span className="ml-2 text-base font-normal text-muted line-through">{formatMoney(sum)}</span>}</p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <section aria-labelledby="bus" className="rounded-[var(--radius-card)] bg-surface p-8">
          <h2 id="bus" className="text-xl font-bold">Обучение за екип</h2>
          <p className="mt-2 max-w-2xl text-body">За фирми предлагаме групов достъп и фактура. Изпратете запитване и ще подготвим оферта.</p>
          <LinkButton href="/business" className="mt-5">Обучения за бизнеса</LinkButton>
        </section>
        {faqs.length > 0 && <section aria-labelledby="pfaq" className="max-w-3xl"><h2 id="pfaq" className="mb-4 text-2xl font-bold">Въпроси за плащането</h2><FaqList items={faqs} /></section>}
      </Container>
    </>
  );
}
