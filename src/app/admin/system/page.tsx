import { AdminHeader, KeyValue, Table, Td, Th } from "@/components/admin/admin-ui";
import { Alert, Card } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { listBackups } from "@/services/admin/backup";
import { backupNowAction } from "@/features/admin/system-actions";
import { formatDateTime } from "@/lib/format";
import { storageRoot } from "@/lib/storage";

export const metadata = { title: "Архиви и система" };

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2).replace(".", ",")} MB`;

export default async function SystemPage() {
  await requirePermission("backups.manage");
  const [backups, counts, media] = await Promise.all([
    listBackups(),
    Promise.all([db.user.count(), db.course.count(), db.order.count(), db.lesson.count(), db.mediaAsset.count()]),
    db.mediaAsset.aggregate({ _sum: { sizeBytes: true } }),
  ]);
  return (
    <div className="max-w-4xl space-y-8">
      <AdminHeader title="Архиви и система" />
      <Card className="p-6">
        <h2 className="mb-4 text-lg font-bold">Системна информация</h2>
        <KeyValue items={[
          ["Версия на Node.js", process.version], ["Среда", process.env.NODE_ENV ?? "development"], ["База данни", "SQLite (локален файл)"], ["Файлово хранилище", storageRoot()],
          ["Потребители / курсове / уроци", `${counts[0]} / ${counts[1]} / ${counts[3]}`], ["Поръчки", counts[2]], ["Качени файлове", `${counts[4]} · ${mb(media._sum.sizeBytes ?? 0)}`], ["Часова зона за показване", "Europe/Sofia (в базата — UTC)"],
        ]} />
      </Card>
      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-bold">Архиви на базата данни</h2><p className="text-sm text-muted">Пазят се в папка backups/ (извън публичната част и извън Git).</p></div>
          <form action={backupNowAction}><Button type="submit">Създай архив сега</Button></form>
        </div>
        <Alert tone="info" className="mb-4">Възстановяването се прави от командния ред със спряно приложение: <code>npm run db:restore -- backups/&lt;файл&gt;.db</code>. Качените файлове (storage/) се архивират отделно — виж docs/BACKUP_RESTORE.md.</Alert>
        <Table>
          <thead><tr><Th>Файл</Th><Th>Размер</Th><Th>Дата</Th></tr></thead>
          <tbody>
            {backups.map((b) => <tr key={b.name}><Td className="font-mono text-xs">{b.name}</Td><Td>{mb(b.size)}</Td><Td>{formatDateTime(b.date)}</Td></tr>)}
            {backups.length === 0 && <tr><Td className="text-muted">Още няма архиви.</Td></tr>}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
