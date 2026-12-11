import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Container, PageHeader } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { db } from "@/lib/db";
import { mediaUrl } from "@/lib/media";

export const metadata = { title: "Партньори", alternates: { canonical: "/partners" } };

export default async function Partners() {
  const list = await db.partner.findMany({ where: { isVisible: true }, orderBy: { sortOrder: "asc" } });
  return (
    <>
      <PageHeader title="Партньори" description="Организации, с които работим по обучения, практики и съдържание.">
        <Breadcrumbs items={[{ label: "Партньори" }]} />
      </PageHeader>
      <Container className="py-12 sm:py-16">
        {list.length === 0 ? (
          <div className="max-w-2xl">
            <p className="text-[17px] text-body">В момента не публикуваме партньорства. Ако представлявате организация и искате да обучавате екипа си или да създадем съвместна програма, ще се радваме да поговорим.</p>
            <div className="mt-6 flex flex-wrap gap-3"><LinkButton href="/business">Обучения за бизнеса</LinkButton><LinkButton href="/contact" variant="outline">Контакти</LinkButton></div>
          </div>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => (
              <li key={p.id} className="rounded-[var(--radius-card)] border border-line bg-white p-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {mediaUrl(p.logoKey) ? <img src={mediaUrl(p.logoKey)!} alt={p.name} className="h-12 w-auto object-contain" /> : <p className="text-lg font-bold text-ink">{p.name}</p>}
                {p.description && <p className="mt-3 text-[15px] text-body">{p.description}</p>}
                {p.url && <Link href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-3 inline-block text-sm font-semibold text-brand-hover hover:underline">Уебсайт</Link>}
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}
