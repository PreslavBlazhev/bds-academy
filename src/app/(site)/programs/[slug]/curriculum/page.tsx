import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { LinkButton } from "@/components/ui/button";
import { Container, PageHeader } from "@/components/ui/misc";
import { getProgram } from "@/services/programs";
import { formatDuration, formatPrice, LEVEL_LABELS, plural } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const p = await getProgram((await params).slug);
  return p ? { title: `Учебен план — ${p.title}`, robots: p.isDemo ? { index: false } : undefined } : { title: "Не е намерено" };
}

export default async function Curriculum({ params }: Props) {
  const p = await getProgram((await params).slug);
  if (!p) notFound();
  return (
    <>
      <PageHeader title="Учебен план" description={p.title} actions={p.applicationsOpen ? <LinkButton href={`/programs/${p.slug}/apply`}>Кандидатствай</LinkButton> : undefined}>
        <Breadcrumbs items={[{ href: "/programs", label: "Учебни програми" }, { href: `/programs/${p.slug}`, label: p.title }, { label: "Учебен план" }]} />
      </PageHeader>
      <Container className="py-12 sm:py-16">
        <ol className="max-w-4xl space-y-10">
          {p.modules.map((m, i) => (
            <li key={m.id}>
              <h2 className="text-xl font-bold"><span className="mr-2 tabular text-muted">Модул {i + 1}.</span>{m.title}</h2>
              {m.summary && <p className="mt-1 text-body">{m.summary}</p>}
              <div className="mt-4 overflow-x-auto rounded-[var(--radius-card)] border border-line">
                <table className="w-full min-w-[36rem] text-left text-[15px]">
                  <thead className="bg-surface text-sm text-muted"><tr><th className="px-4 py-2.5 font-semibold">Курс</th><th className="px-4 py-2.5 font-semibold">Ниво</th><th className="px-4 py-2.5 font-semibold">Уроци</th><th className="px-4 py-2.5 font-semibold">Продължителност</th><th className="px-4 py-2.5 text-right font-semibold">Цена</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {m.courses.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3"><Link href={`/courses/${c.slug}`} className="font-semibold text-ink hover:text-brand-hover hover:underline">{c.title}</Link></td>
                        <td className="px-4 py-3">{LEVEL_LABELS[c.level]}</td>
                        <td className="px-4 py-3 tabular">{plural(c.lessonCount, "урок", "урока")}</td>
                        <td className="px-4 py-3 tabular">{formatDuration(c.durationSeconds)}</td>
                        <td className="px-4 py-3 text-right tabular">{formatPrice(c.priceCents, c.isFree)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </>
  );
}
