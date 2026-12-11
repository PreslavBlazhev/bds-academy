import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Prose } from "@/components/content/cms";
import { CourseGrid } from "@/components/content/blocks";
import { LinkButton } from "@/components/ui/button";
import { Container, DemoBadge, PageHeader } from "@/components/ui/misc";
import { getProgram } from "@/services/programs";
import { formatDuration, parseJsonList } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const p = await getProgram((await params).slug);
  return p ? { title: p.title, description: p.summary, alternates: { canonical: `/programs/${p.slug}` }, robots: p.isDemo ? { index: false } : undefined } : { title: "Не е намерено" };
}

export default async function ProgramPage({ params }: Props) {
  const p = await getProgram((await params).slug);
  if (!p) notFound();
  const outcomes = parseJsonList(p.outcomes);
  return (
    <>
      <PageHeader title={p.title} description={p.summary} actions={<>
        <LinkButton href={`/programs/${p.slug}/curriculum`} variant="outline">Учебен план</LinkButton>
        {p.applicationsOpen && <LinkButton href={`/programs/${p.slug}/apply`}>Кандидатствай</LinkButton>}
      </>}>
        <Breadcrumbs items={[{ href: "/programs", label: "Учебни програми" }, { label: p.title }]} />
        {p.isDemo && <DemoBadge className="mb-3" />}
      </PageHeader>
      <Container className="space-y-14 py-12 sm:py-16">
        <dl className="flex flex-wrap gap-x-10 gap-y-3 text-[15px]">
          <div><dt className="text-sm text-muted">Модули</dt><dd className="font-semibold text-ink">{p.modules.length}</dd></div>
          <div><dt className="text-sm text-muted">Курсове</dt><dd className="font-semibold text-ink">{p.courseCount}</dd></div>
          <div><dt className="text-sm text-muted">Общо видео и материали</dt><dd className="font-semibold text-ink">{formatDuration(p.totalSeconds)}</dd></div>
          <div><dt className="text-sm text-muted">Прием</dt><dd className="font-semibold text-ink">{p.applicationsOpen ? "Отворен" : "Затворен"}</dd></div>
        </dl>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-10">
            {p.description && <Prose markdown={p.description} />}
            {outcomes.length > 0 && (
              <section aria-labelledby="outcomes"><h2 id="outcomes" className="text-2xl font-bold">Какво ще постигнете</h2>
                <ul className="mt-5 space-y-3">{outcomes.map((o) => <li key={o} className="flex gap-3 text-[16px]"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />{o}</li>)}</ul>
              </section>
            )}
          </div>
          {p.audience && <aside className="h-fit rounded-[var(--radius-card)] bg-surface p-6"><h2 className="font-bold text-ink">За кого е програмата</h2><p className="mt-2 text-[15px] text-body">{p.audience}</p></aside>}
        </div>
        {p.modules.map((m, i) => (
          <section key={m.id} aria-labelledby={`m-${m.id}`}>
            <h2 id={`m-${m.id}`} className="text-2xl font-bold"><span className="mr-2 tabular text-muted">{i + 1}.</span>{m.title}</h2>
            {m.summary && <p className="mb-6 mt-2 max-w-2xl text-body">{m.summary}</p>}
            <CourseGrid courses={m.courses} />
          </section>
        ))}
      </Container>
    </>
  );
}
