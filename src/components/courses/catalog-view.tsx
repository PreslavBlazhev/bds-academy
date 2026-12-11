import { SearchX } from "lucide-react";
import { CatalogFilters, SortSelect } from "@/components/courses/catalog-filters";
import { CourseCard } from "@/components/courses/course-card";
import { Pagination } from "@/components/shared/pagination";
import { Container, EmptyState } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { searchCourses, type CatalogFilters as Filters } from "@/services/catalog";
import { viewerCourseState } from "@/services/viewer";

type SP = Record<string, string | string[] | undefined>;

export function parseCatalogParams(sp: SP): Filters {
  const one = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[])[0] : (sp[k] as string | undefined))?.slice(0, 100);
  const num = (k: string) => {
    const v = Number(one(k));
    return Number.isFinite(v) && v >= 0 && one(k) !== "" && one(k) !== undefined ? Math.min(v, 100000) : undefined;
  };
  const sorts = ["newest", "popular", "price-asc", "price-desc", "start", "alpha"];
  return {
    q: one("q")?.trim() || undefined,
    category: one("category") || undefined,
    instructor: one("instructor") || undefined,
    level: ([] as string[]).concat(sp.level ?? []).slice(0, 3),
    price: one("price") === "free" ? "free" : one("price") === "paid" ? "paid" : undefined,
    minPrice: num("minPrice"),
    maxPrice: num("maxPrice"),
    duration: (["short", "medium", "long"].includes(one("duration") ?? "") ? one("duration") : undefined) as Filters["duration"],
    status: (["upcoming", "active", "enrolling"].includes(one("status") ?? "") ? one("status") : undefined) as Filters["status"],
    certificate: one("certificate") === "1",
    format: one("format") || undefined,
    sort: (sorts.includes(one("sort") ?? "") ? one("sort") : undefined) as Filters["sort"],
    page: Math.max(1, Math.floor(Number(one("page")) || 1)),
  };
}

export async function CatalogView({ searchParams, basePath, forced = {}, hideCategory }: { searchParams: SP; basePath: string; forced?: Partial<Filters>; hideCategory?: boolean }) {
  const filters = { ...parseCatalogParams(searchParams), ...forced };
  const user = await getCurrentUser();
  const [result, categories, instructors, viewer] = await Promise.all([
    searchCourses(filters),
    db.category.findMany({ where: { isVisible: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { slug: true, name: true } }),
    db.instructor.findMany({ where: { isVisible: true }, orderBy: { name: "asc" }, select: { slug: true, name: true } }),
    viewerCourseState(user?.id),
  ]);
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) ([] as string[]).concat(v ?? []).forEach((x) => params.append(k, x));
    params.set("page", String(p));
    return `${basePath}?${params}`;
  };
  return (
    <Container className="py-10">
      <div className="grid gap-10 lg:grid-cols-[17rem_1fr]">
        <aside>
          <CatalogFilters
            values={searchParams}
            categories={categories.map((c) => ({ value: c.slug, label: c.name }))}
            instructors={instructors.map((i) => ({ value: i.slug, label: i.name }))}
            total={result.total}
            hideCategory={hideCategory}
          />
        </aside>
        <section aria-label="Резултати">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] text-muted" aria-live="polite">
              {result.total === 1 ? "1 обучение" : `${result.total} обучения`}
            </p>
            <SortSelect value={(searchParams.sort as string) ?? ""} />
          </div>
          {result.items.length === 0 ? (
            <EmptyState icon={SearchX} title="Няма обучения по тези критерии" action={<LinkButton href={basePath} variant="outline">Изчисти филтрите</LinkButton>}>
              Опитайте с по-малко филтри или друга ключова дума.
            </EmptyState>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {result.items.map((c) => (
                <CourseCard key={c.id} course={c} owned={viewer.owned.has(c.id)} favorite={viewer.favorites.has(c.id)} headingLevel="h2" />
              ))}
            </div>
          )}
          <Pagination page={result.page} pageCount={result.pageCount} href={pageHref} />
        </section>
      </div>
    </Container>
  );
}
