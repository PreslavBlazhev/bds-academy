import "server-only";
import { db } from "@/lib/db";
import { getPublicCourse, type PublicCourse } from "@/services/catalog";
import { evaluateCoupon } from "@/lib/pricing";

export type LandingSection = { id: string; type: string; title: string | null; data: string; isHidden: boolean; sortOrder: number };
export type LandingContent = { headline: string; subheadline: string | null; body: string | null; sections: LandingSection[] };

/** Зарежда публикуваната (или при преглед — текущата) версия на страницата и свързания курс. */
export async function loadLanding(slug: string, kind: "LP" | "OFFER", preview: boolean) {
  const lp = await db.landingPage.findUnique({ where: { slug }, include: { sections: { orderBy: { sortOrder: "asc" } }, coupon: { include: { courses: true, categories: true } } } });
  if (!lp || lp.kind !== kind) return null;
  if (!preview && (lp.status !== "PUBLISHED" || !lp.publishedJson)) return null;
  let content: LandingContent;
  if (preview) content = { headline: lp.headline, subheadline: lp.subheadline, body: lp.body, sections: lp.sections };
  else {
    try {
      content = JSON.parse(lp.publishedJson!) as LandingContent;
    } catch {
      return null;
    }
  }
  const sections = content.sections.filter((s) => !s.isHidden).sort((a, b) => a.sortOrder - b.sortOrder);
  const course: PublicCourse | null = lp.courseId ? (await db.course.findUnique({ where: { id: lp.courseId }, select: { slug: true } }).then((c) => (c ? getPublicCourse(c.slug, { includeUnpublished: preview }) : null))) : null;
  const now = new Date();
  const notStarted = !!lp.startsAt && lp.startsAt > now;
  const expired = !!lp.endsAt && lp.endsAt < now;

  let offerPriceCents: number | null = null;
  if (course && lp.coupon && !course.isFree) {
    const c = lp.coupon;
    const res = evaluateCoupon(
      { ...c, courseIds: c.courses.map((x) => x.courseId), categoryIds: c.categories.map((x) => x.categoryId) },
      [{ key: course.id, courseId: course.id, categoryId: course.categoryId, basePriceCents: course.priceCents, priceCents: course.effectivePriceCents, onSale: course.onSale }],
      0,
      now,
    );
    if (res.ok && res.discountCents > 0) offerPriceCents = course.effectivePriceCents - res.discountCents;
  }
  return { lp, content: { ...content, sections }, course, offerPriceCents, couponCode: lp.coupon?.code ?? null, notStarted, expired };
}

export type LoadedLanding = NonNullable<Awaited<ReturnType<typeof loadLanding>>>;
