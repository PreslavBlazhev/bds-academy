import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminHeader, AdminPager, FilterBar, StatusBadge, Table, Td, Th } from "@/components/admin/admin-ui";
import { LinkButton, Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Badge, EmptyState } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { db } from "@/lib/db";
import { formatDate, formatMoney } from "@/lib/format";
import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";

export const metadata = { title: "Курсове" };

export default async function AdminCourses({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const user = await requireUser("/admin/courses");
  const all = can(user.role, "courses.manage_all");
  if (!all && !can(user.role, "courses.manage_assigned")) redirect("/admin/forbidden");
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.CourseWhereInput = {
    ...(q ? { OR: [{ title: { contains: q } }, { slug: { contains: q } }] } : {}),
    ...(sp.status && ["DRAFT", "PUBLISHED", "HIDDEN", "ARCHIVED"].includes(sp.status) ? { status: sp.status as "DRAFT" } : { status: { not: "ARCHIVED" } }),
    ...(all ? {} : { instructors: { some: { userId: user.id } } }),
  };
  const [rows, total] = await Promise.all([
    db.course.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * 25, take: 25, include: { category: true, _count: { select: { accesses: true } } } }),
    db.course.count({ where }),
  ]);
  return (
    <>
      <AdminHeader title="Курсове" description={`${total} курса${sp.status === "ARCHIVED" ? " в архива" : ""}`} actions={all ? <LinkButton href="/admin/courses/new"><Plus className="h-4 w-4" aria-hidden /> Нов курс</LinkButton> : null} />
      <FilterBar>
        <label className="sr-only" htmlFor="q">Търсене</label>
        <Input id="q" name="q" defaultValue={q} placeholder="Търсене по заглавие…" className="h-10 w-64" />
        <label className="sr-only" htmlFor="status">Статус</label>
        <Select id="status" name="status" defaultValue={sp.status ?? ""} className="h-10 w-48">
          <option value="">Активни (без архив)</option><option value="PUBLISHED">Публикувани</option><option value="DRAFT">Чернови</option><option value="HIDDEN">Скрити</option><option value="ARCHIVED">Архив</option>
        </Select>
        <Button type="submit" variant="outline" size="sm" className="h-10">Филтрирай</Button>
      </FilterBar>
      {rows.length === 0 ? <EmptyState title="Няма курсове">{all ? "Създайте първия курс." : "Нямате възложени курсове."}</EmptyState> : (
        <Table>
          <thead><tr><Th>Курс</Th><Th>Категория</Th><Th>Цена</Th><Th>Курсисти</Th><Th>Статус</Th><Th>Промяна</Th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-surface/60">
                <Td className="max-w-sm"><Link href={`/admin/courses/${c.id}`} className="font-semibold text-ink hover:text-brand-hover hover:underline">{c.title}</Link>{c.isDemo && <Badge tone="warning" className="ml-2">DEMO</Badge>}</Td>
                <Td>{c.category?.name ?? "—"}</Td>
                <Td className="tabular">{c.isFree ? "Безплатен" : formatMoney(c.priceCents)}</Td>
                <Td className="tabular">{c._count.accesses}</Td>
                <Td><StatusBadge status={c.status} /></Td>
                <Td>{formatDate(c.updatedAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <AdminPager page={page} pageCount={Math.ceil(total / 25)} href={(p) => `/admin/courses?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.status ? { status: sp.status } : {}), page: String(p) })}`} />
    </>
  );
}
