import Link from "next/link";
import { Search } from "lucide-react";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { CourseGrid } from "@/components/content/blocks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Container, EmptyState, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { getCourseCards } from "@/services/catalog";
import { containsAny } from "@/lib/search";

export const metadata = { title: "Търсене", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const has = q.length >= 2;
  const [courses, programs, events, posts, resources] = has
    ? await Promise.all([
        getCourseCards({ OR: containsAny(["title", "shortDescription", "description"], q) }, 12, [{ popularity: "desc" }]),
        db.program.findMany({ where: { status: "PUBLISHED", OR: containsAny(["title", "summary"], q) }, take: 5 }),
        db.event.findMany({ where: { status: "PUBLISHED", startsAt: { gte: new Date() }, OR: containsAny(["title", "summary"], q) }, take: 5 }),
        db.post.findMany({ where: { status: "PUBLISHED", publishedAt: { lte: new Date() }, OR: containsAny(["title", "excerpt"], q) }, take: 5 }),
        db.resource.findMany({ where: { status: "PUBLISHED", OR: containsAny(["title", "summary"], q) }, take: 5 }),
      ])
    : [[], [], [], [], []];
  const others = [
    ...programs.map((p) => ({ href: `/programs/${p.slug}`, title: p.title, kind: "Програма", text: p.summary })),
    ...events.map((e) => ({ href: `/${e.kind === "WORKSHOP" ? "workshops" : "seminars"}/${e.slug}`, title: e.title, kind: "Събитие", text: e.summary })),
    ...posts.map((p) => ({ href: `/${p.type === "NEWS" ? "news" : "blog"}/${p.slug}`, title: p.title, kind: p.type === "NEWS" ? "Новина" : "Статия", text: p.excerpt ?? "" })),
    ...resources.map((r) => ({ href: `/resources/${r.slug}`, title: r.title, kind: "Ресурс", text: r.summary })),
  ];
  const total = courses.length + others.length;
  return (
    <>
      <PageHeader title="Търсене" description={has ? `${total} ${total === 1 ? "резултат" : "резултата"} за „${q}“` : "Търсете курсове, програми, събития и статии."}>
        <Breadcrumbs items={[{ label: "Търсене" }]} />
        <form role="search" className="mb-6 flex max-w-xl gap-2">
          <label htmlFor="sq" className="sr-only">Търсене</label>
          <Input id="sq" name="q" type="search" defaultValue={q} placeholder="Например: маркетинг" minLength={2} maxLength={80} />
          <Button type="submit"><Search className="h-4 w-4" aria-hidden /> Търси</Button>
        </form>
      </PageHeader>
      <Container className="space-y-12 py-12 sm:py-16">
        {has && total === 0 && <EmptyState icon={Search} title="Няма резултати" action={<Link href="/courses" className="font-semibold text-brand-hover hover:underline">Разгледайте всички курсове</Link>}>Опитайте с по-кратка или по-обща дума.</EmptyState>}
        {courses.length > 0 && <section aria-labelledby="rc"><h2 id="rc" className="mb-6 text-xl font-bold">Курсове</h2><CourseGrid courses={courses} /></section>}
        {others.length > 0 && (
          <section aria-labelledby="ro"><h2 id="ro" className="mb-2 text-xl font-bold">Друго съдържание</h2>
            <ul className="max-w-3xl divide-y divide-line">{others.map((o) => <li key={o.href} className="py-4"><p className="text-sm text-muted">{o.kind}</p><Link href={o.href} className="text-lg font-semibold text-ink hover:text-brand-hover hover:underline">{o.title}</Link>{o.text && <p className="mt-1 text-[15px] text-body">{o.text}</p>}</li>)}</ul>
          </section>
        )}
      </Container>
    </>
  );
}
