import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { audit } from "@/services/audit";

/** CSV експорт на потребители (без пароли и токени). Защитен срещу CSV/формула инжекции. */
const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "users.export")) return new NextResponse("Forbidden", { status: 403 });
  const q = req.nextUrl.searchParams.get("q")?.slice(0, 100);
  const role = req.nextUrl.searchParams.get("role");
  const rows = await db.user.findMany({
    where: { ...(q ? { OR: [{ email: { contains: q.toLowerCase() } }, { firstName: { contains: q } }, { lastName: { contains: q } }] } : {}), ...(role ? { role: role as "STUDENT" } : {}) },
    orderBy: { createdAt: "desc" },
    take: 10000,
    select: { email: true, firstName: true, lastName: true, role: true, status: true, createdAt: true, lastLoginAt: true, emailVerifiedAt: true, preference: { select: { marketingEmails: true } } },
  });
  const head = ["Имейл", "Име", "Фамилия", "Роля", "Статус", "Регистрация", "Последен вход", "Потвърден имейл", "Маркетинг съгласие"];
  const lines = rows.map((r) => [r.email, r.firstName, r.lastName, r.role, r.status, r.createdAt, r.lastLoginAt, r.emailVerifiedAt ? "да" : "не", r.preference?.marketingEmails ? "да" : "не"].map(cell).join(","));
  await audit({ actorId: user.id, action: "users.export", entityType: "User", summary: `${rows.length} реда` });
  return new NextResponse("﻿" + [head.map(cell).join(","), ...lines].join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="potrebiteli-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
}
