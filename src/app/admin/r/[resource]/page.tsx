import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { AdminHeader, AdminPager, FilterBar, StatusBadge, Table, Td, Th } from "@/components/admin/admin-ui";
import { LinkButton, Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { getResource } from "@/features/admin/resource-defs";
import { listResource } from "@/features/admin/resource-data";
import { formatDate, formatMoney, EVENT_KIND_LABELS } from "@/lib/format";

const ENUMS: Record<string, string> = { ...EVENT_KIND_LABELS, PERCENT: "Процент", FIXED: "Сума", BLOG: "Блог", NEWS: "Новина" };

export async function generateMetadata({ params }: { params: Promise<{ resource: string }> }) {
  return { title: getResource((await params).resource)?.label ?? "Админ" };
}

export default async function ResourceList({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: Promise<{ q?: string; page?: string; deleted?: string }> }) {
  const def = getResource((await params).resource);
  if (!def) notFound();
  await requirePermission(def.permission);
  const sp = await searchParams;
  const q = (sp.q ?? "").slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total, pageCount } = await listResource(def, q, page);
  const id = def.idField ?? "id";
  return (
    <>
      <AdminHeader title={def.label} description={`${total} записа`} actions={def.key !== "email-templates" ? <LinkButton href={`/admin/r/${def.key}/new`}><Plus className="h-4 w-4" aria-hidden /> Нов {def.singular}</LinkButton> : null} />
      {sp.deleted && <Alert tone="success" className="mb-4">Записът е изтрит.</Alert>}
      <FilterBar>
        <label className="sr-only" htmlFor="q">Търсене</label>
        <Input id="q" name="q" defaultValue={q} placeholder="Търсене…" className="h-10 w-64" />
        <Button type="submit" variant="outline" size="sm" className="h-10">Търси</Button>
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState title={q ? "Няма резултати" : `Няма добавени ${def.label.toLowerCase()}`}>{q ? "Опитайте с друга дума." : "Създайте първия запис с бутона горе."}</EmptyState>
      ) : (
        <Table>
          <thead><tr>{def.columns.map((c) => <Th key={c.name}>{c.label}</Th>)}<Th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r[id])} className="hover:bg-surface/60">
                {def.columns.map((c, i) => {
                  const v = r[c.name];
                  const content =
                    c.type === "bool" ? (v ? "Да" : "Не")
                    : c.type === "date" ? (v ? formatDate(v as Date) : "—")
                    : c.type === "status" ? <StatusBadge status={String(v)} />
                    : c.type === "money" ? formatMoney(Number(v ?? 0))
                    : c.type === "enum" ? ENUMS[String(v)] ?? String(v ?? "—")
                    : String(v ?? "—");
                  return (
                    <Td key={c.name} className={i === 0 ? "max-w-md font-semibold text-ink" : undefined}>
                      {i === 0 ? <Link href={`/admin/r/${def.key}/${encodeURIComponent(String(r[id]))}`} className="line-clamp-2 hover:text-brand-hover hover:underline">{content}</Link> : content}
                      {i === 0 && Boolean(r.isDemo) && <Badge tone="warning" className="ml-2">DEMO</Badge>}
                    </Td>
                  );
                })}
                <Td className="text-right"><Link href={`/admin/r/${def.key}/${encodeURIComponent(String(r[id]))}`} className="text-sm font-semibold text-brand-hover hover:underline">Редактирай</Link></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <AdminPager page={page} pageCount={pageCount} href={(p) => `/admin/r/${def.key}?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`} />
    </>
  );
}
