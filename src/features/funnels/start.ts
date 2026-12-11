import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { getOrCreateCart } from "@/services/cart";
import { trackEvent } from "@/services/analytics";
import { writeAttribution } from "@/lib/attribution";
import { sanitizeUtm } from "@/lib/analytics/utm";
import { accessStateOf } from "@/services/access";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/services/auth";

/**
 * „Запиши се“ от рекламна страница: записва клик, пази офертата (атрибуция), добавя курса в количката,
 * прилага промокода на страницата и води към плащане (или към вход/регистрация, ако е нужно).
 */
export async function startFromLanding(req: NextRequest, slug: string, kind: "LP" | "OFFER") {
  const url = (p: string) => new URL(p, req.nextUrl.origin);
  const lp = await db.landingPage.findUnique({ where: { slug }, include: { course: true, coupon: true } });
  const now = new Date();
  if (!lp || lp.kind !== kind || lp.status !== "PUBLISHED" || !lp.course || lp.course.status !== "PUBLISHED" || (lp.startsAt && lp.startsAt > now) || (lp.endsAt && lp.endsAt < now)) {
    return NextResponse.redirect(url(`/${kind === "OFFER" ? "offers" : "lp"}/${slug}`), 303);
  }
  const limited = await rateLimit("lp-start", await clientIp(), 30, 60);
  const utm = sanitizeUtm(req.nextUrl.searchParams) ?? undefined;
  if (limited.ok) await trackEvent({ type: "CTA_CLICK", landingPageId: lp.id, courseId: lp.courseId ?? undefined, utm });
  await writeAttribution({ lp: lp.id, offer: lp.slug, utm });

  const user = await getCurrentUser();
  const course = lp.course;
  if (course.isFree) return NextResponse.redirect(url(`/courses/${course.slug}`), 303);
  if (user) {
    const access = await db.courseAccess.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } });
    if (accessStateOf(access) === "ACTIVE") return NextResponse.redirect(url(`/learn/${course.slug}`), 303);
  }
  const cart = await getOrCreateCart(user?.id ?? null);
  await db.cartItem.upsert({ where: { cartId_courseId: { cartId: cart.id, courseId: course.id } }, create: { cartId: cart.id, courseId: course.id, offerSlug: lp.slug }, update: { offerSlug: lp.slug } });
  if (lp.coupon?.isActive && !cart.couponCode) await db.cart.update({ where: { id: cart.id }, data: { couponCode: lp.coupon.code } });
  return NextResponse.redirect(url(user ? "/checkout" : "/register?returnTo=%2Fcheckout"), 303);
}
