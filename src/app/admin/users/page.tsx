import Link from "next/link";
import { Download } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { AdminHeader, AdminPager, FilterBar, Table, Td, Th } from "@/components/admin/admin-ui";
import { Button, LinkButton } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Badge, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { can, ROLE_LABELS } from "@/lib/permissions";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Потребители" };
const STATUS_LABELS: Record<string, string> = { ACTIVE: "Активен", BLOCKED: "Блокиран", DEACTIVATED: "Деактивиран", DELETION_REQUESTED: "Заявка за изтриване" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }> }) {
  const actor = await requirePermission("users.view");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.UserWhereInput = {
    ...(q ? { OR: [{ email: { contains: q.toLowerCase() } }, { firstName: { contains: q } }, { lastName: { contains: q } }] } : {}),
    ...(sp.role && sp.role in ROLE_LABELS ? { role: sp.role as "STUDENT" } : {}),
    ...(sp.status && sp.status in STATUS_LABELS ? { status: sp.status as "ACTIVE" } : {}),
  };
  const [rows, total] = await Promise.all([
    db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 30, take: 30, select: { id: true, email: true, firstName: true, lastName: true, role: true, status: true, createdAt: true, lastLoginAt: true, isDemo: true, mfaEnabledAt: true, _count: { select: { courseAccesses: true, orders: true } } } }),
    db.user.count({ where }),
  ]);
  const qs = (p: number) => `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.role ? { role: sp.role } : {}), ...(sp.status ? { status: sp.status } : {}), page: String(p) })}`;
  return (
    <>
      <AdminHeader title="Потребители" description={`${total} потребители`} actions={can(actor.role, "users.export") ? <LinkButton href={`/api/admin/export/users?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.role ? { role: sp.role } : {}) })}`} variant="outline" size="sm"><Download className="h-4 w-4" aria-hidden /> Експорт CSV</LinkButton> : null} />
      <FilterBar>
        <label className="sr-only" htmlFor="q">Търсене</label>
        <Input id="q" name="q" defaultValue={q} placeholder="Име или имейл…" className="h-10 w-64" />
        <label className="sr-only" htmlFor="role">Роля</label>
        <Select id="role" name="role" defaultValue={sp.role ?? ""} className="h-10 w-44"><option value="">Всички роли</option>{Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <label className="sr-only" htmlFor="status">Статус</label>
        <Select id="status" name="status" defaultValue={sp.status ?? ""} className="h-10 w-48"><option value="">Всички статуси</option>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Button type="submit" variant="outline" size="sm" className="h-10">Филтрирай</Button>
      </FilterBar>
      {rows.length === 0 ? <EmptyState title="Няма потребители по тези критерии" /> : (
        <Table>
          <thead><tr><Th>Потребител</Th><Th>Роля</Th><Th>Статус</Th><Th>Курсове</Th><Th>Поръчки</Th><Th>Регистрация</Th><Th>Последен вход</Th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="hover:bg-surface/60">
                <Td><Link href={`/admin/users/${u.id}`} className="font-semibold text-ink hover:underline">{u.firstName} {u.lastName}</Link><span className="block text-xs text-muted">{u.email}</span>{u.isDemo && <Badge tone="warning" className="mt-1">DEMO</Badge>}</Td>
                <Td>{ROLE_LABELS[u.role]}{u.mfaEnabledAt && <span className="ml-1 text-xs text-success">· MFA</span>}</Td>
                <Td><Badge tone={u.status === "ACTIVE" ? "success" : "danger"}>{STATUS_LABELS[u.status]}</Badge></Td>
                <Td className="tabular">{u._count.courseAccesses}</Td>
                <Td className="tabular">{u._count.orders}</Td>
                <Td>{formatDate(u.createdAt)}</Td>
                <Td>{u.lastLoginAt ? formatDate(u.lastLoginAt) : "—"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <AdminPager page={page} pageCount={Math.ceil(total / 30)} href={qs} />
    </>
  );
}
