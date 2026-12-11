import { daysAgo } from "@/lib/datetime";
import { AdminHeader, Table, Td, Th } from "@/components/admin/admin-ui";
import { Alert, Card } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Сигурност" };

export default async function SecurityAdmin() {
  await requirePermission("security.view");
  const since = daysAgo(7);
  const [events, failed, locked, admins] = await Promise.all([
    db.securityEvent.findMany({ orderBy: { createdAt: "desc" }, take: 80, include: { user: { select: { email: true } } } }),
    db.securityEvent.count({ where: { type: "LOGIN_FAILED", createdAt: { gte: since } } }),
    db.user.count({ where: { lockedUntil: { gt: new Date() } } }),
    db.user.findMany({ where: { role: { in: ["ADMIN", "OWNER"] } }, select: { email: true, role: true, mfaEnabledAt: true } }),
  ]);
  const noMfa = admins.filter((a) => !a.mfaEnabledAt);
  return (
    <>
      <AdminHeader title="Сигурност" description="Събития по входа и профилите. IP адресите и имейлите на неуспешните опити се пазят само като хешове." />
      {noMfa.length > 0 && <Alert tone="warning" className="mb-4" title="Администратори без двуфакторна защита">{noMfa.map((a) => a.email).join(", ")}</Alert>}
      <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line md:grid-cols-3">
        <div className="bg-white p-5"><dt className="text-sm text-muted">Неуспешни входове (7 дни)</dt><dd className="mt-1 text-2xl font-extrabold tabular">{failed}</dd></div>
        <div className="bg-white p-5"><dt className="text-sm text-muted">Временно заключени профили</dt><dd className="mt-1 text-2xl font-extrabold tabular">{locked}</dd></div>
        <div className="bg-white p-5"><dt className="text-sm text-muted">Администратори с MFA</dt><dd className="mt-1 text-2xl font-extrabold tabular">{admins.length - noMfa.length} / {admins.length}</dd></div>
      </dl>
      <Card className="mb-6 p-5 text-sm text-body">
        <p className="font-semibold text-ink">Активни защити</p>
        <p className="mt-1">Argon2id пароли · сесии в HttpOnly бисквитки с хеширани идентификатори · ограничаване на опитите (вход, регистрация, нулиране) · заключване след 8 грешни опита за 15 мин · CSP с nonce · защита на файловете с проверка на достъпа · одит журнал.</p>
      </Card>
      <Table>
        <thead><tr><Th>Дата</Th><Th>Събитие</Th><Th>Потребител</Th><Th>Детайл</Th></tr></thead>
        <tbody>
          {events.map((e) => <tr key={e.id}><Td className="whitespace-nowrap">{formatDateTime(e.createdAt)}</Td><Td className="font-mono text-xs">{e.type}</Td><Td>{e.user?.email ?? (e.emailHash ? `хеш ${e.emailHash.slice(0, 8)}…` : "—")}</Td><Td className="text-xs">{e.detail ?? ""}</Td></tr>)}
          {events.length === 0 && <tr><Td className="text-muted">Няма събития.</Td></tr>}
        </tbody>
      </Table>
    </>
  );
}
