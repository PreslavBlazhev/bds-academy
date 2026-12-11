import type { Prisma } from "@prisma/client";
import { AdminHeader, AdminPager, FilterBar, Table, Td, Th } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Одит журнал" };

export default async function Audit({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requirePermission("audit.view");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.AuditLogWhereInput = q ? { OR: [{ action: { contains: q } }, { entityType: { contains: q } }, { summary: { contains: q } }] } : {};
  const [rows, total] = await Promise.all([db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 50, include: { actor: { select: { firstName: true, lastName: true, email: true } } } }), db.auditLog.count({ where })]);
  return (
    <>
      <AdminHeader title="Одит журнал" description="Всички административни действия. Записите не могат да се редактират от интерфейса." />
      <FilterBar><Input name="q" defaultValue={q} placeholder="Действие, обект…" className="h-10 w-64" aria-label="Търсене" /><Button type="submit" variant="outline" size="sm" className="h-10">Търси</Button></FilterBar>
      <Table>
        <thead><tr><Th>Дата</Th><Th>Потребител</Th><Th>Действие</Th><Th>Обект</Th><Th>Описание</Th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <Td className="whitespace-nowrap">{formatDateTime(r.createdAt)}</Td>
              <Td>{r.actor ? `${r.actor.firstName} ${r.actor.lastName}` : "Система"}</Td>
              <Td className="font-mono text-xs">{r.action}</Td>
              <Td className="text-xs">{r.entityType}{r.entityId ? ` · ${r.entityId.slice(0, 10)}` : ""}</Td>
              <Td className="max-w-sm truncate">{r.summary ?? ""}</Td>
            </tr>
          ))}
          {rows.length === 0 && <tr><Td className="text-muted">Няма записи.</Td></tr>}
        </tbody>
      </Table>
      <AdminPager page={page} pageCount={Math.ceil(total / 50)} href={(p) => `/admin/audit?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`} />
    </>
  );
}
