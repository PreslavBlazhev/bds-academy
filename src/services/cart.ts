import "server-only";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/security/crypto";
import { effectivePriceCents, isSaleActive } from "@/lib/pricing";
import { accessStateOf } from "@/services/access";

export const CART_COOKIE = "bds_cart";

const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      course: {
        select: {
          id: true, slug: true, title: true, isFree: true, priceCents: true, salePriceCents: true, saleStartsAt: true,
          saleEndsAt: true, imageKey: true, status: true, isDemo: true, categoryId: true, accessType: true, accessDays: true, accessEndsAt: true,
        },
      },
      bundle: { select: { id: true, slug: true, title: true, priceCents: true, status: true, courses: { select: { courseId: true } } } },
    },
  },
};

/** Само четене (безопасно в Server Components). */
export async function findCart(userId: string | null) {
  if (userId) return db.cart.findUnique({ where: { userId }, include: cartInclude });
  const token = (await cookies()).get(CART_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  return db.cart.findUnique({ where: { guestToken: sha256(token) }, include: cartInclude });
}

export type CartWithItems = NonNullable<Awaited<ReturnType<typeof findCart>>>;

/** Създава при нужда (само в Server Actions / Route Handlers — пише бисквитка). */
export async function getOrCreateCart(userId: string | null) {
  const existing = await findCart(userId);
  if (existing) return existing;
  if (userId) return db.cart.create({ data: { userId }, include: cartInclude });
  const token = randomToken(24);
  (await cookies()).set(CART_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
  return db.cart.create({ data: { guestToken: sha256(token) }, include: cartInclude });
}

export async function cartCount(userId: string | null) {
  const cart = await findCart(userId);
  return cart?.items.length ?? 0;
}

/** Обединява гост количката с потребителската след вход/регистрация. */
export async function mergeGuestCart(userId: string) {
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;
  if (!token) return;
  const guest = await db.cart.findUnique({ where: { guestToken: sha256(token) }, include: { items: true } });
  store.delete(CART_COOKIE);
  if (!guest) return;
  const userCart = (await db.cart.findUnique({ where: { userId } })) ?? (await db.cart.create({ data: { userId } }));
  const owned = await db.courseAccess.findMany({ where: { userId } });
  for (const item of guest.items) {
    if (item.courseId) {
      const access = owned.find((a) => a.courseId === item.courseId);
      if (accessStateOf(access ?? null) === "ACTIVE") continue;
      await db.cartItem.upsert({
        where: { cartId_courseId: { cartId: userCart.id, courseId: item.courseId } },
        create: { cartId: userCart.id, courseId: item.courseId, offerSlug: item.offerSlug },
        update: {},
      });
    } else if (item.bundleId) {
      await db.cartItem.upsert({
        where: { cartId_bundleId: { cartId: userCart.id, bundleId: item.bundleId } },
        create: { cartId: userCart.id, bundleId: item.bundleId, offerSlug: item.offerSlug },
        update: {},
      });
    }
  }
  if (guest.couponCode && !userCart.couponCode) await db.cart.update({ where: { id: userCart.id }, data: { couponCode: guest.couponCode } });
  await db.cart.delete({ where: { id: guest.id } });
}

export type CartLine = {
  key: string;
  itemId: string;
  kind: "course" | "bundle";
  courseId: string | null;
  bundleId: string | null;
  categoryId: string | null;
  slug: string;
  title: string;
  imageKey: string | null;
  isDemo: boolean;
  basePriceCents: number;
  priceCents: number;
  onSale: boolean;
  available: boolean;
  bundleCourseIds?: string[];
  accessSnapshot: { accessType: string; accessDays: number | null; accessEndsAt: Date | null };
};

export function cartLines(cart: CartWithItems | null): CartLine[] {
  if (!cart) return [];
  return cart.items.flatMap<CartLine>((item) => {
    if (item.course) {
      const c = item.course;
      return [{
        key: `c:${c.id}`, itemId: item.id, kind: "course", courseId: c.id, bundleId: null, categoryId: c.categoryId,
        slug: c.slug, title: c.title, imageKey: c.imageKey, isDemo: c.isDemo, basePriceCents: c.isFree ? 0 : c.priceCents,
        priceCents: effectivePriceCents(c), onSale: isSaleActive(c), available: c.status === "PUBLISHED",
        accessSnapshot: { accessType: c.accessType, accessDays: c.accessDays, accessEndsAt: c.accessEndsAt },
      }];
    }
    if (item.bundle) {
      const b = item.bundle;
      return [{
        key: `b:${b.id}`, itemId: item.id, kind: "bundle", courseId: null, bundleId: b.id, categoryId: null, slug: b.slug,
        title: b.title, imageKey: null, isDemo: false, basePriceCents: b.priceCents, priceCents: b.priceCents, onSale: false,
        available: b.status === "PUBLISHED", bundleCourseIds: b.courses.map((c) => c.courseId),
        accessSnapshot: { accessType: "UNLIMITED", accessDays: null, accessEndsAt: null },
      }];
    }
    return [];
  });
}
