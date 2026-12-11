import { AdminHeader, Table, Td, Th } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { unsubscribeAction } from "@/features/admin/misc-actions";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Абонати" };

export default async function Newsletter() {
  await requirePermission("marketing.manage");
  const rows = await db.newsletterSubscription.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
  const active = rows.filter((r) => !r.unsubscribedAt).length;
  return (
    <>
      <AdminHeader title="Абонати за бюлетина" description={`${active} активни от ${rows.length}. Маркетингови имейли се изпращат само на хора с изрично съгласие.`} />
      {rows.length === 0 ? <EmptyState title="Няма абонати" /> : (
        <Table>
          <thead><tr><Th>Имейл</Th><Th>Източник</Th><Th>Дата</Th><Th>Статус</Th><Th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="text-ink">{r.email}</Td><Td>{r.source ?? "—"}</Td><Td>{formatDate(r.createdAt)}</Td>
                <Td>{r.unsubscribedAt ? <Badge tone="neutral">Отписан {formatDate(r.unsubscribedAt)}</Badge> : <Badge tone="success">Активен</Badge>}</Td>
                <Td>{!r.unsubscribedAt && <form action={unsubscribeAction}><input type="hidden" name="subId" value={r.id} /><Button type="submit" variant="ghost" size="sm">Отпиши</Button></form>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
