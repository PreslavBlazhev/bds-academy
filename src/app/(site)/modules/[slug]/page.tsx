import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Prose } from "@/components/content/cms";
import { CourseGrid } from "@/components/content/blocks";
import { Container, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { getCourseCards } from "@/services/catalog";

type Props = { params: Promise<{ slug: string }> };
const load = async (slug: string) => {
  const m = await db.module.findUnique({ where: { slug }, include: { courses: { orderBy: { sortOrder: "asc" } }, programs: { include: { program: true } } } });
  return m && m.status === "PUBLISHED" ? m : null;
};
export async function generateMetadata({ params }: Props) {
  const m = await load((await params).slug);
  return m ? { title: m.title, description: m.summary ?? undefined, robots: m.isDemo ? { index: false } : undefined } : { title: "Не е намерено" };
}

export default async function ModulePage({ params }: Props) {
  const m = await load((await params).slug);
  if (!m) notFound();
  const cards = await getCourseCards({ id: { in: m.courses.map((c) => c.courseId) } }, 50);
  const order = new Map(m.courses.map((c, i) => [c.courseId, i]));
  cards.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  const programs = m.programs.filter((p) => p.program.status === "PUBLISHED");
  return (
    <>
      <PageHeader title={m.title} description={m.summary ?? undefined}>
        <Breadcrumbs items={[{ href: "/modules", label: "Учебни модули" }, { label: m.title }]} />
      </PageHeader>
      <Container className="space-y-10 py-12 sm:py-16">
        {m.description && <Prose markdown={m.description} />}
        {programs.length > 0 && <p className="text-[15px] text-body">Модулът е част от: {programs.map((p, i) => <span key={p.programId}>{i > 0 && ", "}<Link href={`/programs/${p.program.slug}`} className="font-semibold text-brand-hover hover:underline">{p.program.title}</Link></span>)}</p>}
        <section aria-labelledby="mc"><h2 id="mc" className="mb-6 text-2xl font-bold">Курсове в модула</h2><CourseGrid courses={cards} /></section>
      </Container>
    </>
  );
}
