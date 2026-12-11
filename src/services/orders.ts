import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { evaluateCoupon, type CouponInput } from "@/lib/pricing";
import { getProvider } from "@/lib/payments/providers";
import type { ProviderEvent } from "@/lib/payments/types";
import { accessStateOf, grantAccessTx } from "@/services/access";
import { cartLines, findCart, type CartLine } from "@/services/cart";
import { audit } from "@/services/audit";
import { notify } from "@/services/notifications";
import { sendTemplateEmail, appUrl } from "@/lib/email";
import { formatMoney, accessLabel } from "@/lib/format";
import { trackEvent } from "@/services/analytics";
import { getSettings } from "@/services/settings";

type Tx = Prisma.TransactionClient;

export class CheckoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CheckoutError";
  }
}

export async function loadCoupon(code: string | null | undefined): Promise<(CouponInput & { id: string; isDemo: boolean }) | null> {
  if (!code) return null;
  const c = await db.coupon.findUnique({
    where: { code: code.trim().toUpperCase().slice(0, 40) },
    include: { courses: { select: { courseId: true } }, categories: { select: { categoryId: true } } },
  });
  if (!c) return null;
  return {
    id: c.id, code: c.code, discountType: c.discountType, discountValue: c.discountValue, startsAt: c.startsAt, endsAt: c.endsAt,
    maxRedemptions: c.maxRedemptions, redemptionCount: c.redemptionCount, perUserLimit: c.perUserLimit, minOrderCents: c.minOrderCents,
    appliesToAll: c.appliesToAll, isActive: c.isActive, combinable: c.combinable, isDemo: c.isDemo,
    courseIds: c.courses.map((x) => x.courseId), categoryIds: c.categories.map((x) => x.categoryId),
  };
}

async function userCouponRedemptions(userId: string | null, couponId: string) {
  if (!userId) return 0;
  return db.couponRedemption.count({ where: { userId, couponId } });
}

/** Изчислява количката изцяло на сървъра. Връща редове, отстъпка и проблеми. */
export async function priceCart(userId: string | null, couponCodeOverride?: string | null) {
  const cart = await findCart(userId);
  const lines = cartLines(cart);
  const owned = userId ? await db.courseAccess.findMany({ where: { userId } }) : [];
  const issues: string[] = [];
  const valid: CartLine[] = [];
  for (const l of lines) {
    if (!l.available) {
      issues.push(`„${l.title}“ вече не се предлага и ще бъде премахнат.`);
      continue;
    }
    if (l.courseId) {
      const a = owned.find((o) => o.courseId === l.courseId);
      if (accessStateOf(a ?? null) === "ACTIVE") {
        issues.push(`Вече имате достъп до „${l.title}“.`);
        continue;
      }
    }
    valid.push(l);
  }
  const subtotalCents = valid.reduce((s, l) => s + l.priceCents, 0);
  const code = couponCodeOverride !== undefined ? couponCodeOverride : cart?.couponCode ?? null;
  let discountCents = 0;
  let perLine: Record<string, number> = {};
  let couponError: string | null = null;
  let coupon: Awaited<ReturnType<typeof loadCoupon>> = null;
  if (code) {
    coupon = await loadCoupon(code);
    const res = evaluateCoupon(coupon, valid, coupon ? await userCouponRedemptions(userId, coupon.id) : 0);
    if (res.ok) {
      discountCents = res.discountCents;
      perLine = res.perLine;
    } else {
      couponError = res.error;
      coupon = null;
    }
  }
  return {
    cart,
    lines: valid,
    issues,
    subtotalCents,
    discountCents,
    totalCents: Math.max(0, subtotalCents - discountCents),
    perLine,
    coupon,
    couponCode: code,
    couponError,
  };
}

async function nextOrderNumber(tx: Tx) {
  const year = new Date().getUTCFullYear();
  const counter = await tx.orderCounter.upsert({ where: { year }, create: { year, value: 1 }, update: { value: { increment: 1 } } });
  return `BDS-${year}-${String(counter.value).padStart(6, "0")}`;
}

export type CheckoutInput = {
  user: { id: string; email: string; firstName: string; lastName: string };
  idempotencyKey: string;
  provider: string;
  billing?: Record<string, string> | null;
  termsVersion: string;
  utm?: Record<string, string> | null;
  landingPageId?: string | null;
};

/**
 * Създава поръчка от количката. Цените и отстъпките се изчисляват наново на сървъра.
 * Повторно изпращане със същия idempotencyKey връща същата поръчка (без дублиране).
 */
export async function createOrderFromCart(input: CheckoutInput): Promise<{ orderId: string; redirectUrl: string }> {
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(input.idempotencyKey)) throw new CheckoutError("Невалидна заявка. Презаредете страницата.");

  const existing = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { payments: true } });
  if (existing) {
    if (existing.userId !== input.user.id) throw new CheckoutError("Невалидна заявка.");
    return { orderId: existing.id, redirectUrl: redirectForOrder(existing.status, existing.id, existing.payments.at(-1)?.id) };
  }

  const priced = await priceCart(input.user.id);
  if (priced.lines.length === 0) throw new CheckoutError("Количката е празна.");
  if (priced.couponCode && priced.couponError) throw new CheckoutError(priced.couponError);

  const isFreeOrder = priced.totalCents === 0;
  const providerId = isFreeOrder ? "free" : input.provider;
  const provider = isFreeOrder ? null : getProvider(providerId);
  if (!isFreeOrder && (!provider || !provider.isAvailable())) throw new CheckoutError("Избраният метод на плащане не е наличен.");

  const isDemo = priced.lines.some((l) => l.isDemo) || !!priced.coupon?.isDemo;

  const { order, payment } = await db.$transaction(async (tx) => {
    // Резервиране на промокода атомарно (предотвратява превишаване на лимита при едновременни покупки).
    if (priced.coupon && priced.discountCents > 0) {
      const c = priced.coupon;
      const res = await tx.coupon.updateMany({
        where: { id: c.id, isActive: true, ...(c.maxRedemptions != null ? { redemptionCount: { lt: c.maxRedemptions } } : {}) },
        data: { redemptionCount: { increment: 1 } },
      });
      if (res.count === 0) throw new CheckoutError("Промокодът е изчерпан.");
    }

    const number = await nextOrderNumber(tx);
    const order = await tx.order.create({
      data: {
        number,
        userId: input.user.id,
        status: "PENDING",
        subtotalCents: priced.subtotalCents,
        discountCents: priced.discountCents,
        totalCents: priced.totalCents,
        couponCode: priced.coupon && priced.discountCents > 0 ? priced.coupon.code : null,
        idempotencyKey: input.idempotencyKey,
        isDemo,
        provider: providerId,
        customerName: `${input.user.firstName} ${input.user.lastName}`.trim(),
        customerEmail: input.user.email,
        billingJson: input.billing ? JSON.stringify(input.billing) : null,
        termsVersion: input.termsVersion,
        utmJson: input.utm ? JSON.stringify(input.utm) : null,
        landingPageId: input.landingPageId ?? null,
        items: {
          create: priced.lines.map((l) => {
            const d = priced.perLine[l.key] ?? 0;
            return {
              courseId: l.courseId,
              bundleId: l.bundleId,
              titleSnapshot: l.title,
              unitPriceCents: l.priceCents,
              discountCents: d,
              totalCents: l.priceCents - d,
              accessSnapshot: JSON.stringify(l.accessSnapshot),
            };
          }),
        },
        history: { create: { toStatus: "PENDING", note: "Поръчката е създадена", actorId: input.user.id } },
      },
    });
    const payment = await tx.payment.create({
      data: { orderId: order.id, provider: providerId, amountCents: priced.totalCents, method: isFreeOrder ? "free" : providerId },
    });
    if (priced.coupon && priced.discountCents > 0) {
      await tx.couponRedemption.create({
        data: { couponId: priced.coupon.id, userId: input.user.id, orderId: order.id, amountCents: priced.discountCents },
      });
    }
    return { order, payment };
  });

  await trackEvent({ type: "CHECKOUT_STARTED", landingPageId: input.landingPageId ?? undefined, utm: input.utm ?? undefined, valueCents: priced.totalCents });

  if (isFreeOrder) {
    await fulfillOrder(order.id, { providerTransactionId: `free_${order.id}`, note: "Безплатна поръчка" });
    return { orderId: order.id, redirectUrl: `/checkout/success?order=${order.id}` };
  }

  const created = await provider!.createPayment({
    paymentId: payment.id,
    orderNumber: order.number,
    amountCents: priced.totalCents,
    currency: "EUR",
    customerEmail: input.user.email,
  });
  await db.$transaction([
    db.payment.update({ where: { id: payment.id }, data: { providerTransactionId: created.providerTransactionId } }),
    db.order.update({ where: { id: order.id }, data: { status: "PROCESSING" } }),
    db.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: "PENDING", toStatus: "PROCESSING", note: "Пренасочване към доставчика на плащане" } }),
  ]);
  return { orderId: order.id, redirectUrl: created.redirectUrl };
}

function redirectForOrder(status: string, orderId: string, paymentId?: string) {
  if (status === "PAID") return `/checkout/success?order=${orderId}`;
  if (status === "FAILED") return `/checkout/failed?order=${orderId}`;
  if (status === "CANCELLED") return `/checkout/cancelled?order=${orderId}`;
  if (status === "PROCESSING" && paymentId) return `/checkout/mock/${paymentId}`;
  return `/checkout/pending?order=${orderId}`;
}

/** Предоставя достъпа и маркира поръчката като платена — в една транзакция, идемпотентно. */
export async function fulfillOrder(orderId: string, opts: { providerTransactionId: string; note?: string }) {
  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: { include: { bundle: { include: { courses: { include: { course: true } } } } } }, payments: true },
    });
    if (order.status === "PAID") return { order, alreadyPaid: true, courseIds: [] as string[] };
    if (!["PENDING", "PROCESSING"].includes(order.status)) throw new Error(`Поръчката е в статус ${order.status} и не може да бъде платена.`);

    await tx.order.update({ where: { id: order.id }, data: { status: "PAID", paidAt: new Date() } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: "PAID", note: opts.note ?? "Плащането е потвърдено" } });
    const payment = order.payments.at(-1);
    if (payment) {
      await tx.payment.update({ where: { id: payment.id }, data: { status: "SUCCEEDED", providerTransactionId: payment.providerTransactionId ?? opts.providerTransactionId } });
    }
    const courseIds: string[] = [];
    for (const item of order.items) {
      if (item.courseId) {
        const snapshot = JSON.parse(item.accessSnapshot) as { accessType: string; accessDays: number | null; accessEndsAt: string | null };
        await grantAccessTx(tx, {
          userId: order.userId,
          courseId: item.courseId,
          source: order.totalCents === 0 ? "FREE_ENROLLMENT" : "PURCHASE",
          accessSnapshot: { ...snapshot, accessEndsAt: snapshot.accessEndsAt ? new Date(snapshot.accessEndsAt) : null },
          orderId: order.id,
          reason: `Поръчка ${order.number}`,
        });
        courseIds.push(item.courseId);
      } else if (item.bundle) {
        for (const bc of item.bundle.courses) {
          await grantAccessTx(tx, {
            userId: order.userId,
            courseId: bc.courseId,
            source: "BUNDLE",
            accessSnapshot: { accessType: bc.course.accessType, accessDays: bc.course.accessDays, accessEndsAt: bc.course.accessEndsAt },
            orderId: order.id,
            reason: `Пакет „${item.titleSnapshot}“, поръчка ${order.number}`,
          });
          courseIds.push(bc.courseId);
        }
      }
    }
    if (courseIds.length) await tx.course.updateMany({ where: { id: { in: courseIds } }, data: { popularity: { increment: 1 } } });
    // Изчистване на закупените продукти от количката
    const cart = await tx.cart.findUnique({ where: { userId: order.userId } });
    if (cart) {
      await tx.cartItem.deleteMany({
        where: {
          cartId: cart.id,
          OR: [
            { courseId: { in: order.items.map((i) => i.courseId).filter((x): x is string => !!x) } },
            { bundleId: { in: order.items.map((i) => i.bundleId).filter((x): x is string => !!x) } },
          ],
        },
      });
      await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    }
    return { order, alreadyPaid: false, courseIds };
  });

  if (!result.alreadyPaid) {
    await afterPaid(result.order.id, result.courseIds).catch((e) => console.error("afterPaid", e instanceof Error ? e.message : e));
  }
  return result;
}

async function afterPaid(orderId: string, courseIds: string[]) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { user: true, items: true } });
  const courses = await db.course.findMany({ where: { id: { in: courseIds } } });
  await notify(order.userId, {
    type: "ORDER_PAID",
    title: `Поръчка ${order.number} е платена`,
    body: order.items.map((i) => i.titleSnapshot).join(", "),
    linkUrl: "/dashboard/orders",
  });
  if (order.totalCents > 0) {
    await sendTemplateEmail({
      to: order.customerEmail,
      template: "order_confirmed",
      dedupeKey: `order_confirmed:${order.id}`,
      vars: {
        firstName: order.user.firstName,
        orderNumber: order.number,
        total: formatMoney(order.totalCents),
        items: order.items.map((i) => i.titleSnapshot).join(", "),
        ordersUrl: appUrl("/dashboard/orders"),
      },
    });
  }
  for (const c of courses) {
    await notify(order.userId, { type: "ACCESS_GRANTED", title: `Имате достъп до „${c.title}“`, linkUrl: `/learn/${c.slug}` });
    await sendTemplateEmail({
      to: order.customerEmail,
      template: "access_granted",
      dedupeKey: `access_granted:${order.id}:${c.id}`,
      vars: { firstName: order.user.firstName, courseTitle: c.title, accessInfo: accessLabel(c) + ".", courseUrl: appUrl(`/learn/${c.slug}`) },
    });
  }
  await trackEvent({
    type: "PURCHASE",
    landingPageId: order.landingPageId ?? undefined,
    utm: order.utmJson ? JSON.parse(order.utmJson) : undefined,
    valueCents: order.totalCents,
  });
}

async function releaseCoupon(tx: Tx, orderId: string) {
  const red = await tx.couponRedemption.findUnique({ where: { orderId } });
  if (red) {
    await tx.couponRedemption.delete({ where: { id: red.id } });
    await tx.coupon.update({ where: { id: red.couponId }, data: { redemptionCount: { decrement: 1 } } });
  }
}

/**
 * Обработва нормализирано събитие от доставчик (webhook или симулатор).
 * Проверява сума, валута, плащане и статус; дублираните събития се игнорират.
 */
export async function processPaymentEvent(event: ProviderEvent) {
  const payment = await db.payment.findUnique({ where: { id: event.paymentId }, include: { order: true } });
  if (!payment) throw new Error("Непознато плащане.");
  if (payment.provider !== event.provider) throw new Error("Несъответствие на доставчика.");
  if (payment.providerTransactionId && payment.providerTransactionId !== event.providerTransactionId) throw new Error("Несъответствие на транзакцията.");

  // Idempotency: уникален (provider, providerEventId)
  try {
    await db.paymentEvent.create({
      data: {
        paymentId: payment.id,
        provider: event.provider,
        providerEventId: event.providerEventId,
        type: event.outcome,
        payload: JSON.stringify({ outcome: event.outcome, amountCents: event.amountCents, currency: event.currency }),
      },
    });
  } catch {
    return { duplicate: true as const, orderId: payment.orderId };
  }

  if (event.outcome === "SUCCEEDED") {
    if (event.amountCents !== payment.amountCents || event.currency !== payment.currency) {
      await db.$transaction(async (tx) => {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "FAILED", failureReason: "Несъответствие в сумата или валутата" } });
        await tx.order.update({ where: { id: payment.orderId }, data: { status: "FAILED" } });
        await tx.orderStatusHistory.create({ data: { orderId: payment.orderId, fromStatus: payment.order.status, toStatus: "FAILED", note: "Несъответствие в сумата" } });
        await releaseCoupon(tx, payment.orderId);
      });
      throw new Error("Несъответствие в сумата.");
    }
    await fulfillOrder(payment.orderId, { providerTransactionId: event.providerTransactionId });
  } else if (event.outcome === "FAILED" || event.outcome === "CANCELLED") {
    const status = event.outcome === "FAILED" ? "FAILED" : "CANCELLED";
    await db.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId } });
      if (!["PENDING", "PROCESSING"].includes(order.status)) return;
      await tx.payment.update({ where: { id: payment.id }, data: { status, failureReason: event.failureReason ?? null } });
      await tx.order.update({ where: { id: order.id }, data: { status } });
      await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: status, note: event.failureReason ?? (status === "FAILED" ? "Плащането е неуспешно" : "Плащането е отказано") } });
      await releaseCoupon(tx, order.id);
    });
  } else if (event.outcome === "PENDING") {
    await db.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId } });
      if (order.status !== "PENDING" && order.status !== "PROCESSING") return;
      await tx.payment.update({ where: { id: payment.id }, data: { status: "PENDING" } });
      if (order.status !== "PROCESSING") {
        await tx.order.update({ where: { id: order.id }, data: { status: "PROCESSING" } });
      }
      await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: "PROCESSING", note: "Плащането очаква потвърждение от банката" } });
    });
  }
  return { duplicate: false as const, orderId: payment.orderId };
}

/** Възстановяване на сума (пълно или частично) с опционално отнемане на достъпа. */
export async function refundOrder(params: { orderId: string; amountCents: number; reason: string; revokeAccess: boolean; actorId: string }) {
  const order = await db.order.findUniqueOrThrow({ where: { id: params.orderId }, include: { payments: true } });
  if (!["PAID", "PARTIALLY_REFUNDED"].includes(order.status)) throw new Error("Само платени поръчки могат да бъдат възстановени.");
  const remaining = order.totalCents - order.refundedCents;
  if (!Number.isInteger(params.amountCents) || params.amountCents <= 0 || params.amountCents > remaining) {
    throw new Error(`Сумата трябва да е между 0,01 и ${formatMoney(remaining)}.`);
  }
  const payment = order.payments.find((p) => p.status === "SUCCEEDED" || p.status === "PARTIALLY_REFUNDED");
  let providerRefundId: string | null = null;
  if (order.provider !== "free") {
    const provider = getProvider(order.provider);
    if (!provider || !payment?.providerTransactionId) throw new Error("Доставчикът на плащането не е наличен.");
    providerRefundId = (await provider.refund({ providerTransactionId: payment.providerTransactionId, amountCents: params.amountCents })).providerRefundId;
  }
  const full = params.amountCents === remaining;
  await db.$transaction(async (tx) => {
    await tx.refund.create({
      data: { orderId: order.id, amountCents: params.amountCents, reason: params.reason, revokeAccess: params.revokeAccess && full, providerRefundId, createdById: params.actorId },
    });
    const newStatus = full ? "REFUNDED" : "PARTIALLY_REFUNDED";
    await tx.order.update({ where: { id: order.id }, data: { refundedCents: { increment: params.amountCents }, status: newStatus } });
    await tx.orderStatusHistory.create({
      data: { orderId: order.id, fromStatus: order.status, toStatus: newStatus, note: `Възстановени ${formatMoney(params.amountCents)}: ${params.reason}`, actorId: params.actorId },
    });
    if (payment) await tx.payment.update({ where: { id: payment.id }, data: { status: full ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
    if (full && params.revokeAccess) {
      const accesses = await tx.courseAccess.findMany({ where: { orderId: order.id, status: "ACTIVE" } });
      for (const a of accesses) {
        await tx.courseAccess.update({ where: { id: a.id }, data: { status: "REVOKED", revokedAt: new Date(), revokeReason: "Възстановена сума" } });
        await tx.courseAccessEvent.create({ data: { accessId: a.id, action: "REVOKED", reason: "Възстановена сума по поръчка " + order.number, actorId: params.actorId } });
      }
    }
  });
  await audit({ actorId: params.actorId, action: "order.refund", entityType: "Order", entityId: order.id, summary: `Възстановяване ${formatMoney(params.amountCents)} по ${order.number}`, data: { amountCents: params.amountCents, revokeAccess: params.revokeAccess } });
}

/** Безплатно записване за безплатен курс (без количка). */
export async function enrollFree(user: { id: string }, courseId: string) {
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course || course.status !== "PUBLISHED") throw new CheckoutError("Курсът не е наличен.");
  if (!course.isFree) throw new CheckoutError("Този курс не е безплатен.");
  await db.$transaction(async (tx) => {
    await grantAccessTx(tx, {
      userId: user.id,
      courseId,
      source: "FREE_ENROLLMENT",
      accessSnapshot: { accessType: course.accessType, accessDays: course.accessDays, accessEndsAt: course.accessEndsAt },
      reason: "Безплатно записване",
    });
    await tx.course.update({ where: { id: courseId }, data: { popularity: { increment: 1 } } });
  });
  await notify(user.id, { type: "ACCESS_GRANTED", title: `Записахте се за „${course.title}“`, linkUrl: `/learn/${course.slug}` });
  return course;
}

export async function termsVersion() {
  return (await getSettings("privacy")).termsVersion;
}
