import { AdminHeader, AdminPager, FilterBar, Table, Td, Th } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Alert, Badge, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { deleteMediaAction, altTextAction } from "@/features/admin/media-actions";
import { formatDate } from "@/lib/format";
import { MediaUploader } from "@/components/admin/media-uploader";
import { ConfirmButton } from "@/components/admin/confirm-button";

export const metadata = { title: "Файлове и медия" };
const KINDS: Record<string, string> = { IMAGE: "Изображение", VIDEO: "Видео", DOCUMENT: "Документ", PRESENTATION: "Презентация", SUBTITLE: "Субтитри", ARCHIVE: "Архив" };
const size = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`).replace(".", ",");

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ q?: string; kind?: string; page?: string; error?: string }> }) {
  await requirePermission("media.manage");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const where = { ...(q ? { filename: { contains: q } } : {}), ...(sp.kind && sp.kind in KINDS ? { kind: sp.kind } : {}) };
  const [rows, total] = await Promise.all([db.mediaAsset.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * 30, take: 30, include: { course: { select: { title: true } } } }), db.mediaAsset.count({ where })]);
  return (
    <>
      <AdminHeader title="Файлове и медия" description="Изображенията са публични. Видеата, документите и материалите са защитени и се отдават само на курсисти с достъп." />
      {sp.error && <Alert tone="error" className="mb-4">{sp.error.slice(0, 200)}</Alert>}
      <div className="mb-6"><MediaUploader /></div>
      <FilterBar>
        <Input name="q" defaultValue={q} placeholder="Име на файл…" className="h-10 w-56" aria-label="Търсене" />
        <Select name="kind" defaultValue={sp.kind ?? ""} className="h-10 w-44" aria-label="Вид"><option value="">Всички видове</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Button type="submit" variant="outline" size="sm" className="h-10">Филтрирай</Button>
      </FilterBar>
      {rows.length === 0 ? <EmptyState title="Няма файлове" /> : (
        <Table>
          <thead><tr><Th>Файл</Th><Th>Вид</Th><Th>Размер</Th><Th>Достъп</Th><Th>Курс</Th><Th>Дата</Th><Th /></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <Td>
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {m.kind === "IMAGE" && m.visibility === "PUBLIC" ? <img src={mediaUrl(m.storageKey) ?? ""} alt={m.altText ?? ""} className="h-10 w-14 rounded object-cover" /> : null}
                    <div className="min-w-0"><p className="truncate font-medium text-ink">{m.filename}</p>
                      {m.kind === "IMAGE" && <form action={altTextAction} className="mt-1 flex gap-1"><input type="hidden" name="id" value={m.id} /><Input name="altText" defaultValue={m.altText ?? ""} placeholder="Алтернативен текст" className="h-7 w-48 text-xs" aria-label="Алтернативен текст" /><Button type="submit" variant="ghost" size="sm" className="h-7">Запази</Button></form>}
                    </div>
                  </div>
                </Td>
                <Td>{KINDS[m.kind] ?? m.kind}</Td><Td className="tabular">{size(m.sizeBytes)}</Td>
                <Td><Badge tone={m.visibility === "PUBLIC" ? "neutral" : "brand"}>{m.visibility === "PUBLIC" ? "Публичен" : "Защитен"}</Badge>{m.isDemo && <Badge tone="warning" className="ml-1">DEMO</Badge>}</Td>
                <Td>{m.course?.title ?? "—"}</Td><Td>{formatDate(m.createdAt)}</Td>
                <Td><form action={deleteMediaAction}><input type="hidden" name="id" value={m.id} /><ConfirmButton variant="ghost" size="sm" message="Файлът ще бъде изтрит окончателно.">Изтрий</ConfirmButton></form></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <AdminPager page={page} pageCount={Math.ceil(total / 30)} href={(p) => `/admin/media?${new URLSearchParams({ ...(q ? { q } : {}), ...(sp.kind ? { kind: sp.kind } : {}), page: String(p) })}`} />
    </>
  );
}
