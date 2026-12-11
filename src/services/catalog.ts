import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { containsAny } from "@/lib/search";
import { effectivePriceCents, isSaleActive } from "@/lib/pricing";

export const PUBLIC_COURSE_WHERE: Prisma.CourseWhereInput = { status: "PUBLISHED" };

const cardSelect = {
  id: true, slug: true, title: true, shortDescription: true, level: true, format: true, isDemo: true, isFree: true,
  priceCents: true, salePriceCents: true, saleStartsAt: true, saleEndsAt: true, imageKey: true, durationMinutes: true,
  certificateEnabled: true, startsAt: true, enrollmentEndsAt: true, accessType: true, accessDays: true, accessEndsAt: true,
  publishedAt: true, popularity: true, isFeatured: true,
  category: { select: { slug: true, name: true, icon: true } },
  instructors: { select: { instructor: { select: { name: true, slug: true } } }, orderBy: { sortOrder: "asc" as const } },
  sections: {
    where: { isHidden: false },
    select: { lessons: { where: { isHidden: false }, select: { durationSeconds: true } } },
  },
} satisfies Prisma.CourseSelect;

type RawCard = Prisma.CourseGetPayload<{ select: typeof cardSelect }>;

export type CourseCardData = ReturnType<typeof toCard>;

function toCard(c: RawCard) {
  const lessons = c.sections.flatMap((s) => s.lessons);
  const computedSeconds = lessons.reduce((s, l) => s + l.durationSeconds, 0);
  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    shortDescription: c.shortDescription,
    level: c.level,
    format: c.format,
    isDemo: c.isDemo,
    isFree: c.isFree,
    imageKey: c.imageKey,
    certificateEnabled: c.certificateEnabled,
    startsAt: c.startsAt,
    category: c.category,
    instructor: c.instructors[0]?.instructor ?? null,
    lessonCount: lessons.length,
    durationSeconds: c.durationMinutes ? c.durationMinutes * 60 : computedSeconds,
    priceCents: effectivePriceCents(c),
    basePriceCents: c.priceCents,
    onSale: isSaleActive(c),
    accessType: c.accessType,
    accessDays: c.accessDays,
    accessEndsAt: c.accessEndsAt,
  };
}

export type CatalogFilters = {
  q?: string;
  category?: string;
  instructor?: string;
  level?: string[];
  price?: "free" | "paid";
  minPrice?: number;
  maxPrice?: number;
  duration?: "short" | "medium" | "long";
  status?: "upcoming" | "active" | "enrolling";
  certificate?: boolean;
  format?: string;
  sort?: "newest" | "popular" | "price-asc" | "price-desc" | "start" | "alpha";
  page?: number;
};

export const PAGE_SIZE = 9;

/** Каталог: филтрите, които могат да се изразят в SQL, се прилагат в базата; цената/продължителността — след изчисление. */
export async function searchCourses(f: CatalogFilters) {
  const now = new Date();
  const where: Prisma.CourseWhereInput = { ...PUBLIC_COURSE_WHERE };
  const and: Prisma.CourseWhereInput[] = [];
  if (f.q) {
    const q = f.q.slice(0, 80);
    and.push({ OR: containsAny(["title", "shortDescription", "description"], q) });
  }
  if (f.category) and.push({ OR: [{ category: { slug: f.category } }, { subcategory: { slug: f.category } }, { category: { parent: { slug: f.category } } }] });
  if (f.instructor) and.push({ instructors: { some: { instructor: { slug: f.instructor } } } });
  if (f.level?.length) and.push({ level: { in: f.level.filter((l) => ["BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(l)) as never } });
  if (f.price === "free") and.push({ isFree: true });
  if (f.price === "paid") and.push({ isFree: false });
  if (f.certificate) and.push({ certificateEnabled: true });
  if (f.format && ["SELF_PACED", "LIVE", "HYBRID"].includes(f.format)) and.push({ format: f.format as never });
  if (f.status === "upcoming") and.push({ startsAt: { gt: now } });
  if (f.status === "active") and.push({ OR: [{ startsAt: null }, { startsAt: { lte: now } }] });
  if (f.status === "enrolling") and.push({ OR: [{ enrollmentEndsAt: null }, { enrollmentEndsAt: { gt: now } }] });
  if (and.length) where.AND = and;

  const orderBy: Prisma.CourseOrderByWithRelationInput[] =
    f.sort === "popular" ? [{ popularity: "desc" }] :
    f.sort === "alpha" ? [{ title: "asc" }] :
    f.sort === "start" ? [{ startsAt: "asc" }] :
    [{ publishedAt: "desc" }, { createdAt: "desc" }];

  // Броят курсове е малък/среден; за много голям каталог — виж docs/ARCHITECTURE.md (денормализирана цена).
  const rows = await db.course.findMany({ where, orderBy, select: cardSelect, take: 500 });
  let cards = rows.map(toCard);
  if (f.minPrice != null) cards = cards.filter((c) => c.priceCents >= f.minPrice! * 100);
  if (f.maxPrice != null) cards = cards.filter((c) => c.priceCents <= f.maxPrice! * 100);
  if (f.duration === "short") cards = cards.filter((c) => c.durationSeconds < 2 * 3600);
  if (f.duration === "medium") cards = cards.filter((c) => c.durationSeconds >= 2 * 3600 && c.durationSeconds <= 10 * 3600);
  if (f.duration === "long") cards = cards.filter((c) => c.durationSeconds > 10 * 3600);
  if (f.sort === "price-asc") cards.sort((a, b) => a.priceCents - b.priceCents);
  if (f.sort === "price-desc") cards.sort((a, b) => b.priceCents - a.priceCents);

  const total = cards.length;
  const page = Math.max(1, Math.min(f.page ?? 1, Math.max(1, Math.ceil(total / PAGE_SIZE))));
  return { total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)), items: cards.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) };
}

export async function getCourseCards(where: Prisma.CourseWhereInput, take = 6, orderBy: Prisma.CourseOrderByWithRelationInput[] = [{ publishedAt: "desc" }]) {
  const rows = await db.course.findMany({ where: { ...PUBLIC_COURSE_WHERE, ...where }, select: cardSelect, take, orderBy });
  return rows.map(toCard);
}

export async function getCategoriesWithCounts() {
  const cats = await db.category.findMany({
    where: { isVisible: true, parentId: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { courses: { where: PUBLIC_COURSE_WHERE } } } },
  });
  return cats.map((c) => ({ id: c.id, slug: c.slug, name: c.name, description: c.description, icon: c.icon, courseCount: c._count.courses }));
}

/** Публичните данни на курс. Съдържанието на заключените уроци и видео адресите НЕ се включват. */
export async function getPublicCourse(slug: string, opts: { includeUnpublished?: boolean } = {}) {
  const course = await db.course.findUnique({
    where: { slug },
    include: {
      category: { select: { slug: true, name: true, icon: true } },
      instructors: { orderBy: { sortOrder: "asc" }, include: { instructor: true } },
      faqs: { orderBy: { sortOrder: "asc" } },
      sections: {
        where: { isHidden: false },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true, title: true, summary: true,
          lessons: {
            where: { isHidden: false },
            orderBy: { sortOrder: "asc" },
            select: { id: true, slug: true, title: true, type: true, durationSeconds: true, isPreview: true, _count: { select: { resources: true } } },
          },
        },
      },
      quizzes: { where: { isPublished: true }, select: { id: true } },
    },
  });
  if (!course) return null;
  if (course.status !== "PUBLISHED" && !opts.includeUnpublished) return null;
  const lessons = course.sections.flatMap((s) => s.lessons);
  const computedSeconds = lessons.reduce((s, l) => s + l.durationSeconds, 0);
  return {
    ...course,
    draftData: undefined,
    lessonCount: lessons.length,
    resourceCount: lessons.reduce((s, l) => s + l._count.resources, 0),
    durationSeconds: course.durationMinutes ? course.durationMinutes * 60 : computedSeconds,
    effectivePriceCents: effectivePriceCents(course),
    onSale: isSaleActive(course),
  };
}

export type PublicCourse = NonNullable<Awaited<ReturnType<typeof getPublicCourse>>>;

export async function relatedCourses(courseId: string, categoryId: string | null) {
  return getCourseCards({ id: { not: courseId }, ...(categoryId ? { categoryId } : {}) }, 3, [{ popularity: "desc" }]);
}
