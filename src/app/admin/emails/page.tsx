import Link from "next/link";
import { AdminHeader, Table, Td, Th } from "@/components/admin/admin-ui";
import { Alert, Badge, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Изпратени имейли" };

export default async function Emails() {
  await requirePermission("settings.operational");
  const rows = await db.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  const transport = env().EMAIL_TRANSPORT;
  return (
    <>
      <AdminHeader title="Изпратени имейли" description="Журнал на системните имейли." />
      {transport === "capture" && <Alert tone="info" className="mb-4" title="Локален режим">Имейлите не се изпращат реално — записват се локално в storage/mail и могат да се прегледат оттук. За реално изпращане настройте SMTP (виж docs/DEPLOYMENT.md).</Alert>}
      {rows.length === 0 ? <EmptyState title="Няма изпратени имейли" /> : (
        <Table>
          <thead><tr><Th>Дата</Th><Th>Шаблон</Th><Th>До</Th><Th>Тема</Th><Th>Статус</Th><Th /></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <Td>{formatDateTime(e.createdAt)}</Td><Td className="font-mono text-xs">{e.templateKey}</Td><Td>{e.toEmail}</Td><Td className="max-w-xs truncate">{e.subject}</Td>
                <Td><Badge tone={e.status === "SENT" || e.status === "CAPTURED" ? "success" : "danger"}>{e.status}</Badge>{e.error && <span className="block text-xs text-danger">{e.error.slice(0, 80)}</span>}</Td>
                <Td>{e.previewKey && <Link href={`/api/admin/mail-preview/${e.id}`} target="_blank" className="text-sm font-semibold text-brand-hover hover:underline">Преглед</Link>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
