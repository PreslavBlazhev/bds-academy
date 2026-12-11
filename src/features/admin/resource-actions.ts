"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { assertPermission } from "@/lib/auth/current";
import { audit } from "@/services/audit";
import { getResource } from "@/features/admin/resource-defs";
import { parseFields } from "@/features/admin/parse-fields";
import type { FormState } from "@/lib/validation/auth";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Delegate = { findUnique: any; create: any; update: any; delete: any; findFirst: any };
const delegate = (model: string) => (db as unknown as Record<string, Delegate>)[model];

export async function saveResourceAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const def = getResource(String(fd.get("_resource")));
  if (!def) return { error: "Непознат ресурс." };
  const user = await assertPermission(def.permission);
  const id = String(fd.get("_id") ?? "");
  const { data, errors } = parseFields(def.fields, fd);
  if (def.key === "coupons") {
    if (typeof data.code === "string") {
      const code = data.code.toUpperCase();
      data.code = code;
      if (!/^[A-Z0-9_-]{3,40}$/.test(code)) errors.code = "Само латински букви, цифри, тире и долна черта (3–40).";
    }
    if (data.discountType === "PERCENT" && typeof data.discountValue === "number" && (data.discountValue < 1 || data.discountValue > 100)) errors.discountValue = "Процентът трябва да е между 1 и 100.";
    if (data.startsAt && data.endsAt && (data.endsAt as Date) < (data.startsAt as Date)) errors.endsAt = "Крайната дата е преди началната.";
  }
  if (def.key === "events" && data.startsAt && data.endsAt && (data.endsAt as Date) < (data.startsAt as Date)) errors.endsAt = "Краят е преди началото.";
  if (Object.keys(errors).length) return { fieldErrors: errors, error: "Проверете маркираните полета." };
  const model = delegate(def.model);
  const idField = def.idField ?? "id";
  let savedId = id;
  try {
    if (id) {
      await model.update({ where: { [idField]: id }, data });
    } else {
      const row = await model.create({ data: { ...(def.defaults ?? {}), ...data } });
      savedId = row[idField];
    }
  } catch (e) {
    const msg = e instanceof Error && /Unique constraint/i.test(e.message) ? "Вече съществува запис с този адрес или код." : "Записът не беше запазен.";
    return { error: msg };
  }
  await audit({ actorId: user.id, action: `${def.key}.${id ? "update" : "create"}`, entityType: def.model, entityId: savedId, summary: String(data[def.titleField] ?? "") });
  revalidatePath("/", "layout");
  if (!id) redirect(`/admin/r/${def.key}/${encodeURIComponent(savedId)}?saved=1`);
  return { ok: true, message: "Промените са запазени." };
}

export async function deleteResourceAction(fd: FormData) {
  const def = getResource(String(fd.get("_resource")));
  if (!def || def.key === "email-templates") redirect("/admin");
  const user = await assertPermission(def.permission);
  const id = String(fd.get("_id") ?? "");
  const model = delegate(def.model);
  try {
    if (def.key === "coupons") {
      const used = await db.couponRedemption.count({ where: { couponId: id } });
      if (used > 0) {
        await db.coupon.update({ where: { id }, data: { isActive: false } });
        await audit({ actorId: user.id, action: "coupons.deactivate", entityType: "coupon", entityId: id });
        redirect(`/admin/r/coupons/${id}?notice=${encodeURIComponent("Промокодът е използван и не може да се изтрие — деактивиран е.")}`);
      }
    }
    await model.delete({ where: { [def.idField ?? "id"]: id } });
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect
    const hasStatus = def.fields.some((f) => f.name === "status");
    if (hasStatus) {
      await model.update({ where: { id }, data: { status: "ARCHIVED" } });
      redirect(`/admin/r/${def.key}/${id}?notice=${encodeURIComponent("Записът се използва и не може да се изтрие — архивиран е.")}`);
    }
    redirect(`/admin/r/${def.key}/${id}?notice=${encodeURIComponent("Записът се използва от други данни и не може да се изтрие.")}`);
  }
  await audit({ actorId: user.id, action: `${def.key}.delete`, entityType: def.model, entityId: id });
  revalidatePath("/", "layout");
  redirect(`/admin/r/${def.key}?deleted=1`);
}
