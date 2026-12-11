import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Badge, Container, DemoBadge, EmptyState, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { mediaUrl } from "@/lib/media";

export const metadata = { title: "Учебни програми", description: "Подредени пътища на обучение от няколко курса.", alternates: { canonical: "/programs" } };

export default async function Programs() {
  const programs = await db.program.findMany({ where: { status: "PUBLISHED" }, orderBy: { sortOrder: "asc" }, include: { modules: { include: { module: { include: { _count: { select: { courses: true } } } } } } } });
  return (
    <>
      <PageHeader title="Учебни програми" description="Програмата обединява няколко курса в последователен път — от основите до практическото приложение.">
        <Breadcrumbs items={[{ label: "Учебни програми" }]} />
      </PageHeader>
      <Container className="py-12 sm:py-16">
        {programs.length === 0 ? <EmptyState title="Все още няма публикувани програми" /> : (
          <ul className="space-y-6">
            {programs.map((p) => {
              const courses = p.modules.reduce((s, m) => s + m.module._count.courses, 0);
              return (
                <li key={p.id}>
                  <Link href={`/programs/${p.slug}`} className="group grid overflow-hidden rounded-[var(--radius-card)] border border-line bg-white transition-shadow hover:shadow-lift md:grid-cols-[20rem_1fr]">
                    <div className="aspect-[16/10] bg-tint md:aspect-auto">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {mediaUrl(p.imageKey) && <img src={mediaUrl(p.imageKey)!} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="p-6 sm:p-8">
                      <div className="mb-3 flex flex-wrap gap-2">{p.isDemo && <DemoBadge />}{p.applicationsOpen && <Badge tone="success">Прием отворен</Badge>}</div>
                      <h2 className="text-xl font-bold text-ink group-hover:text-brand-hover">{p.title}</h2>
                      <p className="mt-2 text-body">{p.summary}</p>
                      <p className="mt-4 text-sm text-muted">{p.modules.length} {p.modules.length === 1 ? "модул" : "модула"} · {courses} {courses === 1 ? "курс" : "курса"}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Container>
    </>
  );
}
