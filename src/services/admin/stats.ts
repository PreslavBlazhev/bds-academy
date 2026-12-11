import "server-only";
import { db } from "@/lib/db";
import { TZ } from "@/lib/datetime";

export type Period = { from: Date; to: Date; label: string; days: number };

export function resolvePeriod(p?: string, fromStr?: string, toStr?: string): Period {
  const now = new Date();
  if (p === "custom" && fromStr && toStr) {
    const from = new Date(`${fromStr}T00:00:00Z`);
    const to = new Date(`${toStr}T23:59:59Z`);
    if (!isNaN(+from) && !isNaN(+to) && from <= to && +to - +from < 3 * 366 * 86400_000) {
      return { from, to, label: `${fromStr} – ${toStr}`, days: Math.ceil((+to - +from) / 86400_000) };
    }
  }
  const days = ({ "7": 7, "30": 30, "90": 90, "365": 365 } as Record<string, number>)[p ?? "30"] ?? 30;
  return { from: new Date(+now - days * 86400_000), to: now, label: `Последните ${days} дни`, days };
}

const dayKey = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** Статистика от реалните данни. Демо поръчките се изключват по подразбиране. */
export async function dashboardStats(period: Period, includeDemo: boolean) {
  const range = { gte: period.from, lte: period.to };
  const demo = includeDemo ? {} : { isDemo: false };
  const [paidOrders, failed, refunds, regs, activeUsers, completions, certs, events, items, totalUsers, totalCourses] = await Promise.all([
    db.order.findMany({ where: { ...demo, paidAt: range, status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] } }, select: { totalCents: true, refundedCents: true, paidAt: true } }),
    db.order.count({ where: { ...demo, createdAt: range, status: { in: ["FAILED", "CANCELLED"] } } }),
    db.refund.aggregate({ where: { createdAt: range, ...(includeDemo ? {} : { order: { isDemo: false } }) }, _sum: { amountCents: true } }),
    db.user.findMany({ where: { createdAt: range, ...(includeDemo ? {} : { isDemo: false }) }, select: { createdAt: true } }),
    db.lessonProgress.groupBy({ by: ["userId"], where: { lastViewedAt: range } }).then((r) => r.length),
    db.courseProgress.count({ where: { completedAt: range } }),
    db.certificate.count({ where: { issuedAt: range, ...(includeDemo ? {} : { isDemo: false }) } }),
    db.campaignEvent.groupBy({ by: ["type"], where: { createdAt: range }, _count: { _all: true } }),
    db.orderItem.findMany({ where: { order: { ...demo, paidAt: range, status: { in: ["PAID", "PARTIALLY_REFUNDED"] } } }, select: { titleSnapshot: true, totalCents: true, courseId: true } }),
    db.user.count({ where: includeDemo ? {} : { isDemo: false } }),
    db.course.count({ where: { status: "PUBLISHED", ...(includeDemo ? {} : { isDemo: false }) } }),
  ]);
  const gross = paidOrders.reduce((s, o) => s + o.totalCents, 0);
  const refunded = refunds._sum.amountCents ?? 0;

  // Дневни серии (агрегирани по седмици при дълъг период)
  const bucketDays = period.days > 120 ? 7 : 1;
  const buckets = new Map<string, { revenue: number; orders: number; registrations: number }>();
  const steps = Math.ceil(period.days / bucketDays) + 1;
  const keyFor = (d: Date) => {
    if (bucketDays === 1) return dayKey(d);
    const idx = Math.floor((+d - +period.from) / (bucketDays * 86400_000));
    return dayKey(new Date(+period.from + idx * bucketDays * 86400_000));
  };
  for (let i = 0; i < steps; i++) {
    const d = new Date(+period.from + i * bucketDays * 86400_000);
    if (d > period.to) break;
    buckets.set(keyFor(d), { revenue: 0, orders: 0, registrations: 0 });
  }
  for (const o of paidOrders) {
    const b = buckets.get(keyFor(o.paidAt!));
    if (b) { b.revenue += o.totalCents; b.orders += 1; }
  }
  for (const u of regs) {
    const b = buckets.get(keyFor(u.createdAt));
    if (b) b.registrations += 1;
  }
  const series = [...buckets.entries()].map(([date, v]) => ({ date, ...v, revenue: v.revenue / 100 }));

  const byCourse = new Map<string, { title: string; revenue: number; count: number }>();
  for (const i of items) {
    const k = i.courseId ?? i.titleSnapshot;
    const cur = byCourse.get(k) ?? { title: i.titleSnapshot, revenue: 0, count: 0 };
    cur.revenue += i.totalCents;
    cur.count += 1;
    byCourse.set(k, cur);
  }
  const topCourses = [...byCourse.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6);
  const ev = (t: string) => events.find((e) => e.type === t)?._count._all ?? 0;
  const funnel = [
    { step: "Посещения на оферти", value: ev("LP_VIEW") },
    { step: "Прегледи на курсове", value: ev("COURSE_VIEW") },
    { step: "Регистрации", value: ev("REGISTRATION") },
    { step: "Започнати поръчки", value: ev("CHECKOUT_STARTED") },
    { step: "Плащания", value: ev("PURCHASE") },
  ];
  return {
    kpi: {
      revenueCents: gross - refunded,
      grossCents: gross,
      refundedCents: refunded,
      paidOrders: paidOrders.length,
      avgOrderCents: paidOrders.length ? Math.round(gross / paidOrders.length) : 0,
      failedOrders: failed,
      registrations: regs.length,
      activeStudents: activeUsers,
      completions,
      certificates: certs,
      totalUsers,
      totalCourses,
    },
    series,
    bucketDays,
    topCourses,
    funnel,
  };
}
