"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { getOrCreateCart, findCart } from "@/services/cart";
import { accessStateOf } from "@/services/access";
import { priceCart } from "@/services/orders";

const id = z.string().min(5).max(40);

type Result = { ok?: boolean; error?: string; message?: string };

async function addCourse(courseId: string, offerSlug?: string | null): Promise<Result> {
  const user = await getCurrentUser();
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course || course.status !== "PUBLISHED") return { error: "Курсът не е наличен." };
  if (course.isFree) return { error: "Този курс е безплатен — използвайте „Запиши се безплатно“." };
  if (user) {
    const access = await db.courseAccess.findUnique({ where: { userId_courseId: { userId: user.id, courseId } } });
    const state = accessStateOf(access);
    if (state === "ACTIVE") return { error: "Вече имате достъп до този курс." };
    if (state === "EXPIRED" && !course.allowRepurchase) return { error: "Подновяването на този курс не е разрешено." };
  }
  const cart = await getOrCreateCart(user?.id ?? null);
  await db.cartItem.upsert({
    where: { cartId_courseId: { cartId: cart.id, courseId } },
    create: { cartId: cart.id, courseId, offerSlug: offerSlug ?? null },
    update: offerSlug ? { offerSlug } : {},
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Курсът е добавен в количката." };
}

export async function addToCartAction(_prev: Result, fd: FormData): Promise<Result> {
  return addCourse(id.parse(fd.get("courseId")));
}

/** „Купи курса“ — добавя и пренасочва към checkout (вход се изисква там). */
export async function buyNowAction(fd: FormData) {
  const courseId = id.parse(fd.get("courseId"));
  const res = await addCourse(courseId);
  if (res.error && !res.error.includes("Вече имате")) {
    redirect(`/cart?error=${encodeURIComponent(res.error)}`);
  }
  if (res.error) {
    const course = await db.course.findUnique({ where: { id: courseId }, select: { slug: true } });
    redirect(`/learn/${course?.slug ?? ""}`);
  }
  redirect("/checkout");
}

export async function addBundleToCartAction(fd: FormData) {
  const bundleId = id.parse(fd.get("bundleId"));
  const bundle = await db.bundle.findUnique({ where: { id: bundleId } });
  if (!bundle || bundle.status !== "PUBLISHED") redirect("/cart?error=" + encodeURIComponent("Пакетът не е наличен."));
  const user = await getCurrentUser();
  const cart = await getOrCreateCart(user?.id ?? null);
  await db.cartItem.upsert({ where: { cartId_bundleId: { cartId: cart.id, bundleId } }, create: { cartId: cart.id, bundleId }, update: {} });
  redirect("/cart");
}

export async function removeFromCartAction(fd: FormData) {
  const itemId = id.parse(fd.get("itemId"));
  const user = await getCurrentUser();
  const cart = await findCart(user?.id ?? null);
  if (cart) await db.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } }); // IDOR защита: само в собствената количка
  revalidatePath("/", "layout");
}

export async function applyCouponAction(_prev: Result, fd: FormData): Promise<Result> {
  const code = String(fd.get("code") ?? "").trim().toUpperCase().slice(0, 40);
  const user = await getCurrentUser();
  const cart = await findCart(user?.id ?? null);
  if (!cart) return { error: "Количката е празна." };
  if (!code) {
    await db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    revalidatePath("/cart");
    revalidatePath("/checkout");
    return { ok: true, message: "Промокодът е премахнат." };
  }
  if (!/^[A-Z0-9_-]{2,40}$/.test(code)) return { error: "Невалиден промокод." };
  const priced = await priceCart(user?.id ?? null, code);
  if (priced.couponError) return { error: priced.couponError };
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: code } });
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true, message: "Промокодът е приложен." };
}
