import { describe, expect, it } from "vitest";
import { computeAccessExpiry, effectivePriceCents, evaluateCoupon, isSaleActive, type CouponInput, type LineInput } from "@/lib/pricing";

const now = new Date("2026-12-10T12:00:00Z");
const course = { isFree: false, priceCents: 10000, salePriceCents: 7000, saleStartsAt: new Date("2026-12-01T00:00:00Z"), saleEndsAt: new Date("2026-12-31T00:00:00Z") };
const coupon = (over: Partial<CouponInput> = {}): CouponInput => ({
  code: "TEST", discountType: "PERCENT", discountValue: 10, startsAt: null, endsAt: null, maxRedemptions: null, redemptionCount: 0, perUserLimit: 1,
  minOrderCents: null, appliesToAll: true, isActive: true, combinable: false, courseIds: [], categoryIds: [], ...over,
});
const line = (over: Partial<LineInput> = {}): LineInput => ({ key: "a", courseId: "c1", categoryId: "cat1", basePriceCents: 5000, priceCents: 5000, onSale: false, ...over });

describe("промоционална цена", () => {
  it("важи само в периода", () => {
    expect(isSaleActive(course, now)).toBe(true);
    expect(effectivePriceCents(course, now)).toBe(7000);
    expect(effectivePriceCents(course, new Date("2027-01-02T00:00:00Z"))).toBe(10000);
  });
  it("безплатният курс е 0 €", () => expect(effectivePriceCents({ ...course, isFree: true }, now)).toBe(0));
  it("промо цена, по-висока от редовната, се игнорира", () => expect(isSaleActive({ ...course, salePriceCents: 12000 }, now)).toBe(false));
});

describe("промокодове", () => {
  it("процентна отстъпка", () => expect(evaluateCoupon(coupon(), [line()], 0, now)).toMatchObject({ ok: true, discountCents: 500 }));
  it("фиксираната отстъпка не надвишава сумата", () =>
    expect(evaluateCoupon(coupon({ discountType: "FIXED", discountValue: 99999 }), [line()], 0, now)).toMatchObject({ ok: true, discountCents: 5000 }));
  it("изтекъл, неактивен, изчерпан, използван", () => {
    expect(evaluateCoupon(coupon({ endsAt: new Date("2026-01-01") }), [line()], 0, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ isActive: false }), [line()], 0, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ maxRedemptions: 1, redemptionCount: 1 }), [line()], 0, now).ok).toBe(false);
    expect(evaluateCoupon(coupon(), [line()], 1, now).ok).toBe(false);
  });
  it("не се комбинира с промо цена, освен ако е разрешено", () => {
    expect(evaluateCoupon(coupon(), [line({ onSale: true })], 0, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ combinable: true }), [line({ onSale: true })], 0, now).ok).toBe(true);
  });
  it("ограничение по курс и минимална поръчка", () => {
    expect(evaluateCoupon(coupon({ appliesToAll: false, courseIds: ["other"] }), [line()], 0, now).ok).toBe(false);
    expect(evaluateCoupon(coupon({ appliesToAll: false, courseIds: ["c1"] }), [line()], 0, now).ok).toBe(true);
    expect(evaluateCoupon(coupon({ minOrderCents: 6000 }), [line()], 0, now).ok).toBe(false);
  });
  it("разпределя отстъпката по редове без загуба на центове", () => {
    const r = evaluateCoupon(coupon({ discountValue: 33 }), [line({ key: "a", priceCents: 3333 }), line({ key: "b", courseId: "c2", priceCents: 6667 })], 0, now);
    if (!r.ok) throw new Error("expected ok");
    expect(Object.values(r.perLine).reduce((s, v) => s + v, 0)).toBe(r.discountCents);
  });
  it("безплатните редове не получават отстъпка", () => expect(evaluateCoupon(coupon(), [line({ priceCents: 0 })], 0, now).ok).toBe(false));
});

describe("срок на достъп", () => {
  it("неограничен, дни, фиксирана дата", () => {
    expect(computeAccessExpiry({ accessType: "UNLIMITED", accessDays: null, accessEndsAt: null }, now)).toBeNull();
    expect(computeAccessExpiry({ accessType: "DAYS", accessDays: 30, accessEndsAt: null }, now)?.toISOString()).toBe("2027-01-09T12:00:00.000Z");
    const end = new Date("2027-06-01T00:00:00Z");
    expect(computeAccessExpiry({ accessType: "FIXED_DATE", accessDays: null, accessEndsAt: end }, now)).toEqual(end);
  });
});
