import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { AdminHeader, AdminPager, FilterBar, Table, Td, Th } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { accessStateOf } from "@/services/access";
import { changeAccessAction } from "@/features/admin/user-actions";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Достъпи" };
const SOURCE: Record<string, string> = { PURCHASE: "Покупка", FREE_ENROLLMENT: "Безплатно", MANUAL: "Ръчно", BUNDLE: "Пакет" };

export default async function AccessPage({ searchParams }: { searchParams: Promise<{ q?: string; course?: string; state?: string; page?: string; notice?: string }> }) {
  await requirePermission("access.manage");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const now = new Date();
  const soon = new Date(+now + 14 * 86400_000);
  const where: Prisma.CourseAccessWhereInput = {
    ...(q ? { user: { OR: [{ email: { contains: q.toLowerCase() } }, { lastName: { contains: q } }, { firstName: { contains: q } }] } } : {}),
    ...(sp.course ? { courseId: sp.course } : {}),
    ...(sp.state === "active" ? { status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } : {}),
    ...(sp.state === "expiring" ? { status: "ACTIVE", expiresAt: { gt: now, lte: soon } } : {}),
    ...(sp.state === "expired" ? { status: "ACTIVE", expiresAt: { lte: now } } : {}),
    ...(sp.state === "revoked" ? { status: "REVOKED" } : {}),
  };
  const [rows, total, courses] = await Promise.all([
    db.courseAccess.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * 30, take: 30, include: { user: { select: { id: true, firstName: true, lastName: true, email: true } }, course: { select: { title: true } } } }),
    db.courseAccess.count({ where }),
    db.course.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  return (
    <>
      <AdminHeader title="Достъпи до курсове" description={`${total} записа. Ръчно предоставяне — от страницата на потребителя.`} />
      {sp.notice && <Alert tone="success" className="mb-4">{sp.notice.slice(0, 200)}</Alert>}
      <FilterBar>
        <Input name="q" defaultValue={q} placeholder="Потребител…" className="h-10 w-56" aria-label="Потребител" />
        <Select name="course" defaultValue={sp.course ?? ""} className="h-10 w-64" aria-label="Курс"><option value="">Всички курсове</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select>
        <Select name="state" defaultValue={sp.state ?? ""} className="h-10 w-48" aria-label="Състояние"><option value="">Всички</option><option value="active">Активни</option><option value="expiring">Изтичат до 14 дни</option><option value="expired">Изтекли</option><option value="revoked">Прекратени</option></Select>
        <Button type="submit" variant="outline" size="sm" className="h-10">Филтрирай</Button>
      </FilterBar>
      {rows.length === 0 ? <EmptyState title="Няма достъпи по тези критерии" /> : (
        <Table>
          <thead><tr><Th>Потребител</Th><Th>Курс</Th><Th>Източник</Th><Th>Състояние</Th><Th>Валиден до</Th><Th>Действие</Th></tr></thead>
          <tbody>
            {rows.map((a) => {
              const st = accessStateOf(a);
              return (
                <tr key={a.id}>
                  <Td><Link href={`/admin/users/${a.user.id}`} className="font-semibold text-ink hover:underline">{a.user.firstName} {a.user.lastName}</Link><span className="block text-xs text-muted">{a.user.email}</span></Td>
                  <Td>{a.course.title}</Td>
                  <Td>{SOURCE[a.source]}</Td>
                  <Td><Badge tone={st === "ACTIVE" ? "success" : st === "EXPIRED" ? "warning" : "danger"}>{{ ACTIVE: "Активен", EXPIRED: "Изтекъл", REVOKED: "Прекратен", NONE: "—" }[st]}</Badge></Td>
                  <Td>{a.expiresAt ? formatDate(a.expiresAt) : "Неограничен"}</Td>
                  <Td>
                    <form action={changeAccessAction} className="flex items-center gap-1.5">
                      <input type="hidden" name="accessId" value={a.id} /><input type="hidden" name="returnTo" value="access" /><input type="hidden" name="op" value="extend" />
                      <Input name="days" type="number" min={1} max={3650} placeholder="+дни" className="h-8 w-20" aria-label="Дни за удължаване" />
                      <Button type="submit" variant="outline" size="sm" className="h-8">Удължи</Button>
                    </form>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <AdminPager page={page} pageCount={Math.ceil(total / 30)} href={(p) => `/admin/access?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.course ? { course: sp.course } : {}), ...(sp.state ? { state: sp.state } : {}), page: String(p) })}`} />
    </>
  );
}
