import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { ListRow } from "@/components/content/blocks";
import { Container, EmptyState, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";

export const metadata = { title: "Учебни модули", description: "Тематични блокове от курсове.", alternates: { canonical: "/modules" } };

export default async function Modules() {
  const mods = await db.module.findMany({ where: { status: "PUBLISHED" }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { courses: true } }, programs: { include: { program: { select: { title: true, status: true } } } } } });
  return (
    <>
      <PageHeader title="Учебни модули" description="Модулът е тематичен блок от няколко курса. Модулите се комбинират в учебни програми.">
        <Breadcrumbs items={[{ label: "Учебни модули" }]} />
      </PageHeader>
      <Container className="py-10 sm:py-14">
        {mods.length === 0 ? <EmptyState title="Все още няма публикувани модули" /> : (
          <ul className="max-w-4xl divide-y divide-line">
            {mods.map((m) => (
              <ListRow key={m.id} href={`/modules/${m.slug}`} title={m.title} meta={`${m._count.courses} ${m._count.courses === 1 ? "курс" : "курса"}${m.programs.filter((p) => p.program.status === "PUBLISHED").length ? ` · част от ${m.programs.filter((p) => p.program.status === "PUBLISHED").map((p) => p.program.title).join(", ")}` : ""}`}>{m.summary}</ListRow>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}
