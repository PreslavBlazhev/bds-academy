"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertPermission, ForbiddenError } from "@/lib/auth/current";
import { canAssignRole, type AppRole } from "@/lib/permissions";
import { revokeAllSessions } from "@/lib/auth/session";
import { audit, securityEvent } from "@/services/audit";
import { extendAccess, grantAccessTx, revokeAccess } from "@/services/access";
import { refundOrder } from "@/services/orders";
import { requestPasswordReset } from "@/services/auth";
import { notify } from "@/services/notifications";
import { sofiaLocalToUtc } from "@/lib/datetime";
import { parseMoney } from "@/features/admin/parse-fields";

const id = z.string().min(5).max(40);
const back = (userId: string, msg?: string, err?: boolean) => redirect(`/admin/users/${userId}${msg ? `?${err ? "error" : "notice"}=${encodeURIComponent(msg)}` : ""}`);

export async function setRoleAction(fd: FormData) {
  const actor = await assertPermission("users.roles");
  const userId = id.parse(fd.get("userId"));
  const role = z.enum(["STUDENT", "INSTRUCTOR", "EDITOR", "ADMIN", "OWNER"]).parse(fd.get("role")) as AppRole;
  const target = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!canAssignRole(actor.role, role, target.role as AppRole)) back(userId, "Нямате права за тази промяна на ролята.", true);
  if (target.role === "OWNER" && role !== "OWNER") {
    const owners = await db.user.count({ where: { role: "OWNER", status: "ACTIVE" } });
    if (owners <= 1) back(userId, "Не можете да премахнете последния собственик.", true);
  }
  await db.user.update({ where: { id: userId }, data: { role } });
  await revokeAllSessions(userId); // правата влизат в сила с нов вход
  await audit({ actorId: actor.id, action: "user.role", entityType: "User", entityId: userId, summary: `${target.role} → ${role}` });
  await securityEvent({ userId, type: "ROLE_CHANGED", detail: `${target.role}→${role}` });
  back(userId, "Ролята е променена. Потребителят трябва да влезе отново.");
}

export async function setStatusAction(fd: FormData) {
  const actor = await assertPermission("users.manage");
  const userId = id.parse(fd.get("userId"));
  const status = z.enum(["ACTIVE", "BLOCKED", "DEACTIVATED"]).parse(fd.get("status"));
  const target = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (userId === actor.id) back(userId, "Не можете да промените собствения си статус оттук.", true);
  if (target.role === "OWNER" && actor.role !== "OWNER") throw new ForbiddenError();
  if (target.role === "OWNER" && status !== "ACTIVE") {
    const owners = await db.user.count({ where: { role: "OWNER", status: "ACTIVE" } });
    if (owners <= 1) back(userId, "Не можете да блокирате последния собственик.", true);
  }
  await db.user.update({ where: { id: userId }, data: { status, ...(status === "ACTIVE" ? { failedLoginCount: 0, lockedUntil: null, deactivatedAt: null } : {}) } });
  if (status !== "ACTIVE") await revokeAllSessions(userId);
  await audit({ actorId: actor.id, action: `user.status.${status.toLowerCase()}`, entityType: "User", entityId: userId });
  back(userId, "Статусът е обновен.");
}

export async function adminResetPasswordAction(fd: FormData) {
  const actor = await assertPermission("users.manage");
  const userId = id.parse(fd.get("userId"));
  const target = await db.user.findUniqueOrThrow({ where: { id: userId } });
  await requestPasswordReset(target.email);
  await audit({ actorId: actor.id, action: "user.password_reset_sent", entityType: "User", entityId: userId });
  back(userId, "Изпратена е връзка за смяна на паролата до потребителя.");
}

export async function logoutUserAction(fd: FormData) {
  const actor = await assertPermission("users.manage");
  const userId = id.parse(fd.get("userId"));
  await revokeAllSessions(userId);
  await audit({ actorId: actor.id, action: "user.sessions_revoked", entityType: "User", entityId: userId });
  back(userId, "Всички сесии на потребителя са прекратени.");
}

export async function grantAccessAction(fd: FormData) {
  const actor = await assertPermission("access.manage");
  const userId = id.parse(fd.get("userId"));
  const courseId = id.parse(fd.get("courseId"));
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300);
  if (!reason) back(userId, "Въведете причина за ръчния достъп.", true);
  const mode = z.enum(["course", "unlimited", "days", "date"]).parse(fd.get("mode"));
  const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
  let override: Date | null | undefined = undefined;
  if (mode === "unlimited") override = null;
  if (mode === "days") {
    const d = Number(fd.get("days"));
    if (!Number.isInteger(d) || d < 1 || d > 3650) back(userId, "Въведете брой дни (1–3650).", true);
    override = new Date(Date.now() + d * 86400_000);
  }
  if (mode === "date") {
    override = sofiaLocalToUtc(String(fd.get("date") ?? ""));
    if (!override || override < new Date()) back(userId, "Въведете бъдеща дата.", true);
  }
  await db.$transaction((tx) =>
    grantAccessTx(tx, { userId, courseId, source: "MANUAL", accessSnapshot: { accessType: course.accessType, accessDays: course.accessDays, accessEndsAt: course.accessEndsAt }, actorId: actor.id, reason, expiresAtOverride: override }),
  );
  await notify(userId, { type: "ACCESS_GRANTED", title: `Получихте достъп до „${course.title}“`, linkUrl: `/learn/${course.slug}` });
  await audit({ actorId: actor.id, action: "access.grant", entityType: "User", entityId: userId, summary: course.title, data: { mode, reason } });
  back(userId, "Достъпът е предоставен.");
}

export async function changeAccessAction(fd: FormData) {
  const actor = await assertPermission("access.manage");
  const accessId = id.parse(fd.get("accessId"));
  const op = z.enum(["revoke", "extend", "restore", "unlimited"]).parse(fd.get("op"));
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300) || "Ръчна промяна от администратор";
  const access = await db.courseAccess.findUniqueOrThrow({ where: { id: accessId }, include: { course: { select: { title: true } } } });
  if (op === "revoke") await revokeAccess(accessId, actor.id, reason);
  if (op === "unlimited" || op === "restore") await extendAccess(accessId, actor.id, op === "unlimited" ? null : access.expiresAt && access.expiresAt > new Date() ? access.expiresAt : new Date(Date.now() + 30 * 86400_000), reason);
  if (op === "extend") {
    const days = Number(fd.get("days"));
    if (!Number.isInteger(days) || days < 1 || days > 3650) back(access.userId, "Въведете брой дни (1–3650).", true);
    const base = access.expiresAt && access.expiresAt > new Date() ? access.expiresAt : new Date();
    await extendAccess(accessId, actor.id, new Date(+base + days * 86400_000), reason);
  }
  await audit({ actorId: actor.id, action: `access.${op}`, entityType: "CourseAccess", entityId: accessId, summary: access.course.title, data: { reason } });
  revalidatePath("/admin/access");
  const ret = String(fd.get("returnTo") ?? "");
  if (ret === "access") redirect("/admin/access?notice=" + encodeURIComponent("Достъпът е обновен."));
  back(access.userId, "Достъпът е обновен.");
}

export async function refundAction(fd: FormData) {
  const actor = await assertPermission("refunds.manage");
  const orderId = id.parse(fd.get("orderId"));
  const amount = parseMoney(String(fd.get("amount") ?? ""));
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300);
  const go = (msg: string, err = false) => redirect(`/admin/orders/${orderId}?${err ? "error" : "notice"}=${encodeURIComponent(msg)}`);
  if (!reason) go("Въведете причина за възстановяването.", true);
  if (amount == null || Number.isNaN(amount)) go("Въведете валидна сума.", true);
  try {
    await refundOrder({ orderId, amountCents: amount!, reason, revokeAccess: fd.get("revokeAccess") === "on", actorId: actor.id });
  } catch (e) {
    go((e as Error).message, true);
  }
  go("Възстановяването е регистрирано.");
}

export async function orderNoteAction(fd: FormData) {
  const actor = await assertPermission("orders.manage");
  const orderId = id.parse(fd.get("orderId"));
  const note = String(fd.get("note") ?? "").trim().slice(0, 1000);
  await db.orderStatusHistory.create({ data: { orderId, fromStatus: null, toStatus: (await db.order.findUniqueOrThrow({ where: { id: orderId } })).status, note: `Бележка: ${note}`, actorId: actor.id } });
  redirect(`/admin/orders/${orderId}?notice=${encodeURIComponent("Бележката е добавена.")}`);
}

