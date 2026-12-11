import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { createOrderFromCart, enrollFree, processPaymentEvent, refundOrder, CheckoutError } from "@/services/orders";
import { accessStateOf, canViewCourseContent, extendAccess, getAccessState, revokeAccess } from "@/services/access";
import { makeCourse, makeUser } from "../helpers";

const key = () => randomUUID().replace(/-/g, "");

async function cartWith(userId: string, courseId: string, couponCode?: string) {
  const cart = await db.cart.upsert({ where: { userId }, create: { userId, couponCode }, update: { couponCode } });
  await db.cartItem.create({ data: { cartId: cart.id, courseId } });
}

async function checkout(user: { id: string; email: string; firstName: string; lastName: string }, idem = key()) {
  return createOrderFromCart({ user, idempotencyKey: idem, provider: "mock", termsVersion: "1.0" });
}

async function pay(orderId: string, outcome: "SUCCEEDED" | "FAILED" | "CANCELLED" | "PENDING", over: Partial<{ amountCents: number; eventId: string }> = {}) {
  const payment = await db.payment.findFirstOrThrow({ where: { orderId } });
  return processPaymentEvent({ provider: "mock", providerEventId: over.eventId ?? `ev_${key()}`, paymentId: payment.id, providerTransactionId: payment.providerTransactionId!, outcome, amountCents: over.amountCents ?? payment.amountCents, currency: "EUR" });
}

describe("покупка на курс", () => {
  it("успешно плащане дава достъп и маркира поръчката като платена", async () => {
    const user = await makeUser();
    const course = await makeCourse();
    await cartWith(user.id, course.id);
    const { orderId, redirectUrl } = await checkout(user);
    expect(redirectUrl).toMatch(/^\/checkout\/mock\//);
    expect(await getAccessState(user.id, course.id)).toBe("NONE");
    await pay(orderId, "SUCCEEDED");
    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe("PAID");
    expect(order.totalCents).toBe(4900);
    expect(await getAccessState(user.id, course.id)).toBe("ACTIVE");
    expect(await db.cartItem.count({ where: { cart: { userId: user.id } } })).toBe(0);
  });

  it("повторен webhook не създава втори достъп (идемпотентност)", async () => {
    const user = await makeUser();
    const course = await makeCourse();
    await cartWith(user.id, course.id);
    const { orderId } = await checkout(user);
    await pay(orderId, "SUCCEEDED", { eventId: "dup-1" });
    const again = await pay(orderId, "SUCCEEDED", { eventId: "dup-1" });
    expect(again.duplicate).toBe(true);
    expect(await db.courseAccess.count({ where: { userId: user.id } })).toBe(1);
  });

  it("повторно изпращане на формата със същия ключ връща същата поръчка", async () => {
    const user = await makeUser();
    const course = await makeCourse();
    await cartWith(user.id, course.id);
    const idem = key();
    const a = await checkout(user, idem);
    const b = await checkout(user, idem);
    expect(a.orderId).toBe(b.orderId);
    expect(await db.order.count({ where: { userId: user.id } })).toBe(1);
  });

  it("неуспешно и отказано плащане не дават достъп", async () => {
    for (const outcome of ["FAILED", "CANCELLED"] as const) {
      const user = await makeUser();
      const course = await makeCourse();
      await cartWith(user.id, course.id);
      const { orderId } = await checkout(user);
      await pay(orderId, outcome);
      expect((await db.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe(outcome);
      expect(await getAccessState(user.id, course.id)).toBe("NONE");
    }
  });

  it("плащане в очакване не дава достъп", async () => {
    const user = await makeUser();
    const course = await makeCourse();
    await cartWith(user.id, course.id);
    const { orderId } = await checkout(user);
    await pay(orderId, "PENDING");
    expect((await db.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe("PROCESSING");
    expect(await getAccessState(user.id, course.id)).toBe("NONE");
  });

  it("сума, различна от поръчката, се отхвърля", async () => {
    const user = await makeUser();
    const course = await makeCourse();
    await cartWith(user.id, course.id);
    const { orderId } = await checkout(user);
    await expect(pay(orderId, "SUCCEEDED", { amountCents: 1 })).rejects.toThrow();
    expect(await getAccessState(user.id, course.id)).toBe("NONE");
  });

  it("цената се изчислява на сървъра и промокодът се прилага", async () => {
    const user = await makeUser();
    const course = await makeCourse({ priceCents: 10000 });
    await db.coupon.create({ data: { code: "INT20", discountType: "PERCENT", discountValue: 20 } });
    await cartWith(user.id, course.id, "INT20");
    const { orderId } = await checkout(user);
    const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.discountCents).toBe(2000);
    expect(order.totalCents).toBe(8000);
    expect((await db.coupon.findUniqueOrThrow({ where: { code: "INT20" } })).redemptionCount).toBe(1);
  });

  it("празна количка се отказва", async () => {
    const user = await makeUser();
    await expect(checkout(user)).rejects.toBeInstanceOf(CheckoutError);
  });

  it("възстановяване на сума с отнемане на достъпа", async () => {
    const owner = await makeUser({ role: "OWNER" });
    const user = await makeUser();
    const course = await makeCourse();
    await cartWith(user.id, course.id);
    const { orderId } = await checkout(user);
    await pay(orderId, "SUCCEEDED");
    await expect(refundOrder({ orderId, amountCents: 999999, reason: "тест", revokeAccess: true, actorId: owner.id })).rejects.toThrow();
    await refundOrder({ orderId, amountCents: 4900, reason: "тест", revokeAccess: true, actorId: owner.id });
    expect((await db.order.findUniqueOrThrow({ where: { id: orderId } })).status).toBe("REFUNDED");
    expect(await getAccessState(user.id, course.id)).toBe("REVOKED");
  });
});

describe("достъп", () => {
  it("безплатно записване", async () => {
    const user = await makeUser();
    const course = await makeCourse({ isFree: true, priceCents: 0 });
    await enrollFree(user, course.id);
    expect(await getAccessState(user.id, course.id)).toBe("ACTIVE");
  });

  it("платен курс не може да се запише като безплатен", async () => {
    const user = await makeUser();
    const course = await makeCourse();
    await expect(enrollFree(user, course.id)).rejects.toBeInstanceOf(CheckoutError);
  });

  it("изтекъл достъп, удължаване, прекратяване", async () => {
    const owner = await makeUser({ role: "OWNER" });
    const user = await makeUser();
    const course = await makeCourse();
    const access = await db.courseAccess.create({ data: { userId: user.id, courseId: course.id, source: "MANUAL", startsAt: new Date(Date.now() - 10 * 86400_000), expiresAt: new Date(Date.now() - 86400_000) } });
    expect(accessStateOf(access)).toBe("EXPIRED");
    expect(await canViewCourseContent({ id: user.id, role: "STUDENT" }, course.id)).toBe(false);
    await extendAccess(access.id, owner.id, new Date(Date.now() + 30 * 86400_000), "удължаване");
    expect(await getAccessState(user.id, course.id)).toBe("ACTIVE");
    await revokeAccess(access.id, owner.id, "тест");
    expect(await getAccessState(user.id, course.id)).toBe("REVOKED");
    expect(await db.courseAccessEvent.count({ where: { accessId: access.id } })).toBeGreaterThanOrEqual(2);
  });

  it("персоналът вижда съдържанието без покупка, курсистът — не", async () => {
    const course = await makeCourse();
    const admin = await makeUser({ role: "ADMIN" });
    const student = await makeUser();
    expect(await canViewCourseContent({ id: admin.id, role: "ADMIN" }, course.id)).toBe(true);
    expect(await canViewCourseContent({ id: student.id, role: "STUDENT" }, course.id)).toBe(false);
  });
});
