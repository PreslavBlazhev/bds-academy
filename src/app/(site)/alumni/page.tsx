import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { LinkButton } from "@/components/ui/button";
import { Container, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";

export const metadata = { title: "Завършили", alternates: { canonical: "/alumni" } };

export default async function Alumni() {
  // Реални числа от базата; демо записите не се броят.
  const [certs, completed] = await Promise.all([
    db.certificate.count({ where: { revokedAt: null, isDemo: false } }),
    db.courseProgress.count({ where: { completedAt: { not: null }, course: { isDemo: false } } }),
  ]);
  return (
    <>
      <PageHeader title="Завършили" description="Курсистите, които са завършили обучение в академията.">
        <Breadcrumbs items={[{ href: "/community", label: "Общност" }, { label: "Завършили" }]} />
      </PageHeader>
      <Container className="max-w-3xl space-y-10 py-12 sm:py-16">
        {certs + completed > 0 ? (
          <dl className="grid gap-6 sm:grid-cols-2">
            <div className="border-t-2 border-brand pt-4"><dt className="text-sm text-muted">Завършени курсове</dt><dd className="mt-1 text-3xl font-extrabold tabular">{completed}</dd></div>
            <div className="border-t-2 border-brand pt-4"><dt className="text-sm text-muted">Издадени сертификати</dt><dd className="mt-1 text-3xl font-extrabold tabular">{certs}</dd></div>
          </dl>
        ) : <p className="text-[17px] text-body">Академията е нова и все още няма завършили курсисти. Тук ще публикуваме истории на завършилите — само с тяхно изрично съгласие.</p>}
        <section aria-labelledby="what"><h2 id="what" className="text-xl font-bold">Какво получавате след завършване</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-[16px] text-body">
            <li>Достъпът до курса остава според условията на курса — можете да преглеждате уроците отново.</li>
            <li>Сертификатът (ако курсът предлага такъв) има уникален код за онлайн проверка от работодатели.</li>
            <li>Информация за нови курсове по темата, ако сте дали съгласие за имейли.</li>
          </ul>
        </section>
        <div className="flex flex-wrap gap-3"><LinkButton href="/certificates/verify">Проверка на сертификат</LinkButton><LinkButton href="/courses" variant="outline">Курсове</LinkButton></div>
      </Container>
    </>
  );
}
