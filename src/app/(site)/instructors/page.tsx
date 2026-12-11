import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { Container, EmptyState, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { Avatar } from "@/components/content/avatar";

export const metadata = { title: "Преподаватели", alternates: { canonical: "/instructors" } };

export default async function Instructors() {
  const list = await db.instructor.findMany({ where: { isVisible: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { courses: { where: { course: { status: "PUBLISHED" } } } } } } });
  return (
    <>
      <PageHeader title="Преподаватели" description="Хората, които създават и водят обученията в академията.">
        <Breadcrumbs items={[{ label: "Преподаватели" }]} />
      </PageHeader>
      <Container className="py-12 sm:py-16">
        {list.length === 0 ? <EmptyState title="Все още няма публикувани преподаватели" /> : (
          <ul className="grid gap-x-10 gap-y-2 md:grid-cols-2">
            {list.map((i) => (
              <li key={i.id}>
                <Link href={`/instructors/${i.slug}`} className="group flex gap-4 border-b border-line py-5">
                  <Avatar name={i.name} photoKey={i.photoKey} />
                  <span className="min-w-0">
                    <span className="block text-lg font-bold text-ink group-hover:text-brand-hover">{i.name}</span>
                    {i.title && <span className="block text-sm text-muted">{i.title}</span>}
                    <span className="mt-1 block text-sm text-body">{i._count.courses} {i._count.courses === 1 ? "курс" : "курса"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}
