// Чиста логика за ценообразуване (без база) — изпълнява се САМО на сървъра при checkout.
export type PricedCourse = {
  isFree: boolean;
  priceCents: number;
  salePriceCents: number | null;
  saleStartsAt: Date | null;
  saleEndsAt: Date | null;
};

export function isSaleActive(c: PricedCourse, now = new Date()) {
  if (c.salePriceCents == null || c.salePriceCents >= c.priceCents) return false;
  if (c.saleStartsAt && c.saleStartsAt > now) return false;
  if (c.saleEndsAt && c.saleEndsAt < now) return false;
  return true;
}

export function effectivePriceCents(c: PricedCourse, now = new Date()) {
  if (c.isFree) return 0;
  return isSaleActive(c, now) ? (c.salePriceCents as number) : c.priceCents;
}

export type CouponInput = {
  code: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  startsAt: Date | null;
  endsAt: Date | null;
  maxRedemptions: number | null;
  redemptionCount: number;
  perUserLimit: number;
  minOrderCents: number | null;
  appliesToAll: boolean;
  isActive: boolean;
  combinable: boolean;
  courseIds: string[];
  categoryIds: string[];
};

export type LineInput = {
  key: string;
  courseId: string | null;
  categoryId: string | null;
  basePriceCents: number;
  priceCents: number; // ефективна цена (вкл. промоция)
  onSale: boolean;
  bundleCourseIds?: string[];
};

export type CouponResult = { ok: true; discountCents: number; perLine: Record<string, number> } | { ok: false; error: string };

export function evaluateCoupon(coupon: CouponInput | null, lines: LineInput[], userRedemptions: number, now = new Date()): CouponResult {
  if (!coupon) return { ok: false, error: "Невалиден промокод." };
  if (!coupon.isActive) return { ok: false, error: "Промокодът не е активен." };
  if (coupon.startsAt && coupon.startsAt > now) return { ok: false, error: "Промокодът още не е валиден." };
  if (coupon.endsAt && coupon.endsAt < now) return { ok: false, error: "Промокодът е изтекъл." };
  if (coupon.maxRedemptions != null && coupon.redemptionCount >= coupon.maxRedemptions) return { ok: false, error: "Промокодът е изчерпан." };
  if (userRedemptions >= coupon.perUserLimit) return { ok: false, error: "Вече сте използвали този промокод." };

  const eligible = lines.filter((l) => {
    if (l.priceCents <= 0) return false;
    if (l.onSale && !coupon.combinable) return false;
    if (coupon.appliesToAll) return true;
    if (l.courseId && coupon.courseIds.includes(l.courseId)) return true;
    if (l.categoryId && coupon.categoryIds.includes(l.categoryId)) return true;
    if (l.bundleCourseIds?.some((id) => coupon.courseIds.includes(id))) return true;
    return false;
  });
  if (eligible.length === 0) return { ok: false, error: "Промокодът не важи за продуктите в количката." };

  const subtotal = lines.reduce((s, l) => s + l.priceCents, 0);
  if (coupon.minOrderCents != null && subtotal < coupon.minOrderCents) {
    return { ok: false, error: "Сумата на поръчката е под минималната за този промокод." };
  }

  const eligibleTotal = eligible.reduce((s, l) => s + l.priceCents, 0);
  let discount =
    coupon.discountType === "PERCENT"
      ? Math.round((eligibleTotal * Math.min(100, Math.max(0, coupon.discountValue))) / 100)
      : Math.min(eligibleTotal, Math.max(0, coupon.discountValue));
  discount = Math.min(discount, eligibleTotal);

  // Разпределяне по редове пропорционално (последният ред поема закръглянето).
  const perLine: Record<string, number> = {};
  let assigned = 0;
  eligible.forEach((l, i) => {
    const share = i === eligible.length - 1 ? discount - assigned : Math.floor((discount * l.priceCents) / eligibleTotal);
    perLine[l.key] = share;
    assigned += share;
  });
  return { ok: true, discountCents: discount, perLine };
}

export function computeAccessExpiry(
  course: { accessType: string; accessDays: number | null; accessEndsAt: Date | null },
  from = new Date(),
): Date | null {
  if (course.accessType === "DAYS" && course.accessDays && course.accessDays > 0) {
    return new Date(from.getTime() + course.accessDays * 24 * 60 * 60 * 1000);
  }
  if (course.accessType === "FIXED_DATE" && course.accessEndsAt) return course.accessEndsAt;
  return null;
}

export function clampPercent(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, Math.round(n)));
}
