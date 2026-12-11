import Link from "next/link";
import { SearchX, X } from "lucide-react";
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

const LEVEL_CHIP: Record<string, string> = { BEGINNER: "Начинаещи", INTERMEDIATE: "Средно напреднали", ADVANCED: "Напреднали" };
const VALUE_CHIP: Record<string, Record<string, string>> = {
  price: { free: "Безплатни", paid: "Платени" },
  duration: { short: "До 2 часа", medium: "2 – 10 часа", long: "Над 10 часа" },
  status: { active: "Активни", upcoming: "Предстоящи", enrolling: "На запис" },
  format: { SELF_PACED: "Онлайн, в удобно време", LIVE: "Онлайн на живо", HYBRID: "Смесено" },
};

/** Избраните филтри като чипове; всеки чип е връзка, която премахва само себе си. */
function activeChips(sp: SP, basePath: string, names: { category: Map<string, string>; instructor: Map<string, string> }) {
  const chips: { key: string; label: string; href: string }[] = [];
  const without = (key: string, value?: string) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (k === "page") continue;
      for (const x of ([] as string[]).concat(v ?? [])) if (!(k === key && (value === undefined || x === value))) params.append(k, x);
    }
    return `${basePath}${params.size ? `?${params}` : ""}`;
  };
  for (const [k, raw] of Object.entries(sp)) {
    if (k === "sort" || k === "page") continue;
    for (const v of ([] as string[]).concat(raw ?? []).filter(Boolean).slice(0, 5)) {
      let label: string | undefined;
      if (k === "q") label = `„${v.slice(0, 40)}“`;
      else if (k === "level") label = LEVEL_CHIP[v];
      else if (k === "category") label = names.category.get(v);
      else if (k === "instructor") label = names.instructor.get(v);
      else if (k === "minPrice") label = `от ${v} €`;
      else if (k === "maxPrice") label = `до ${v} €`;
      else if (k === "certificate") label = "Със сертификат";
      else label = VALUE_CHIP[k]?.[v];
      if (label) chips.push({ key: `${k}=${v}`, label, href: without(k, k === "level" ? v : undefined) });
    }
  }
  return chips;
}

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
  const chips = activeChips(searchParams, basePath, {
    category: new Map(categories.map((c) => [c.slug, c.name])),
    instructor: new Map(instructors.map((i) => [i.slug, i.name])),
  });
  return (
    <Container className="py-8 sm:py-10">
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr] lg:gap-8">
        <aside>
          <CatalogFilters
            values={searchParams}
            categories={categories.map((c) => ({ value: c.slug, label: c.name }))}
            instructors={instructors.map((i) => ({ value: i.slug, label: i.name }))}
            total={result.total}
            hideCategory={hideCategory}
          />
        </aside>
        <section aria-label="Резултати" className="min-w-0 rounded-[20px] border border-line-strong/70 bg-tint p-4 sm:p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] text-body" aria-live="polite">
              <strong className="font-display text-lg font-extrabold text-navy tabular">{result.total}</strong> {result.total === 1 ? "обучение" : "обучения"}
            </p>
            <SortSelect value={(searchParams.sort as string) ?? ""} />
          </div>
          {chips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-line-strong pb-4">
              <span className="text-sm font-semibold text-body">Избрани:</span>
              <ul className="flex flex-wrap gap-2">
                {chips.map((c) => (
                  <li key={c.key}>
                    <Link href={c.href} scroll={false} className="inline-flex items-center gap-1.5 rounded-full border border-brand bg-white py-1 pl-3 pr-2 text-sm font-semibold text-brand-hover shadow-[var(--shadow-soft)] transition-colors hover:bg-brand hover:text-white">
                      {c.label}
                      <X className="h-3.5 w-3.5" aria-hidden />
                      <span className="sr-only">— премахни филтъра</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={basePath} scroll={false} className="ml-auto text-sm font-bold text-brand-hover hover:underline">Изчисти всички</Link>
            </div>
          )}
          {result.items.length === 0 ? (
            <EmptyState className="bg-white" icon={SearchX} title="Няма обучения по тези критерии" action={<LinkButton href={basePath} variant="outline">Изчисти филтрите</LinkButton>}>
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
