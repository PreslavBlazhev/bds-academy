import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { CourseGrid } from "@/components/content/blocks";
import { Container, DemoBadge } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { getCourseCards } from "@/services/catalog";
import { Avatar } from "@/components/content/avatar";

type Props = { params: Promise<{ slug: string }> };
const load = async (slug: string) => db.instructor.findFirst({ where: { slug, isVisible: true } });

export async function generateMetadata({ params }: Props) {
  const i = await load((await params).slug);
  return i ? { title: i.name, description: i.title ?? undefined, robots: i.isDemo ? { index: false } : undefined } : { title: "Не е намерено" };
}

export default async function InstructorPage({ params }: Props) {
  const i = await load((await params).slug);
  if (!i) notFound();
  const courses = await getCourseCards({ instructors: { some: { instructorId: i.id } } }, 24);
  const links = [i.website && { href: i.website, label: "Уебсайт" }, i.linkedin && { href: i.linkedin, label: "LinkedIn" }].filter(Boolean) as { href: string; label: string }[];
  return (
    <>
      <div className="bg-grad-light border-b border-line-strong">
        <Container className="py-10 sm:py-14">
          <Breadcrumbs items={[{ href: "/instructors", label: "Преподаватели" }, { label: i.name }]} />
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <Avatar name={i.name} photoKey={i.photoKey} size="h-24 w-24 text-3xl" />
            <div>
              {i.isDemo && <DemoBadge className="mb-2" />}
              <h1 className="text-3xl font-bold sm:text-4xl">{i.name}</h1>
              {i.title && <p className="mt-1 text-lg text-muted">{i.title}</p>}
              {links.length > 0 && <p className="mt-3 flex gap-4 text-[15px]">{links.map((l) => <a key={l.href} href={l.href} rel="noopener noreferrer nofollow" target="_blank" className="font-semibold text-brand-hover hover:underline">{l.label}</a>)}</p>}
            </div>
          </div>
        </Container>
      </div>
      <Container className="space-y-12 py-12 sm:py-16">
        {i.bio && <p className="max-w-3xl whitespace-pre-line text-[17px] leading-relaxed text-body">{i.bio}</p>}
        <section aria-labelledby="ic"><h2 id="ic" className="mb-6 text-2xl font-bold">Курсове</h2>{courses.length ? <CourseGrid courses={courses} /> : <p className="text-muted">Все още няма публикувани курсове.</p>}</section>
      </Container>
    </>
  );
}
