import Link from "next/link";
import { AdminHeader, AdminPager, FilterBar, Table, Td, Th } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Badge, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { revokeCertificateAction } from "@/features/admin/misc-actions";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Сертификати" };

export default async function CertificatesAdmin({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requirePermission("certificates.manage");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const where = q ? { OR: [{ code: { contains: q.toUpperCase() } }, { recipientName: { contains: q } }, { courseTitle: { contains: q } }] } : {};
  const [rows, total] = await Promise.all([db.certificate.findMany({ where, orderBy: { issuedAt: "desc" }, skip: (page - 1) * 30, take: 30 }), db.certificate.count({ where })]);
  return (
    <>
      <AdminHeader title="Сертификати" description={`${total} издадени. Сертификатите се издават автоматично при изпълнени условия.`} />
      <FilterBar><Input name="q" defaultValue={q} placeholder="Код, име или курс…" className="h-10 w-64" aria-label="Търсене" /><Button type="submit" variant="outline" size="sm" className="h-10">Търси</Button></FilterBar>
      {rows.length === 0 ? <EmptyState title="Няма издадени сертификати" /> : (
        <Table>
          <thead><tr><Th>Код</Th><Th>Получател</Th><Th>Курс</Th><Th>Дата</Th><Th>Статус</Th><Th /></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <Td className="font-mono text-xs">{c.code}{c.isDemo && <Badge tone="warning" className="ml-2">DEMO</Badge>}</Td>
                <Td><Link href={`/admin/users/${c.userId}`} className="hover:underline">{c.recipientName}</Link></Td>
                <Td>{c.courseTitle}</Td>
                <Td>{formatDate(c.issuedAt)}</Td>
                <Td>{c.revokedAt ? <Badge tone="danger">Отменен</Badge> : <Badge tone="success">Валиден</Badge>}</Td>
                <Td className="whitespace-nowrap">
                  <a href={`/api/certificates/${c.id}/pdf`} className="mr-3 text-sm font-semibold text-brand-hover hover:underline">PDF</a>
                  <form action={revokeCertificateAction} className="inline-flex gap-1">
                    <input type="hidden" name="certId" value={c.id} /><input type="hidden" name="op" value={c.revokedAt ? "restore" : "revoke"} />
                    {!c.revokedAt && <Input name="reason" placeholder="причина" className="h-8 w-32" aria-label="Причина за отмяна" maxLength={300} />}
                    <Button type="submit" variant={c.revokedAt ? "outline" : "danger"} size="sm" className="h-8">{c.revokedAt ? "Възстанови" : "Отмени"}</Button>
                  </form>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <AdminPager page={page} pageCount={Math.ceil(total / 30)} href={(p) => `/admin/certificates?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`} />
    </>
  );
}
