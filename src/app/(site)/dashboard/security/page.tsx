import { DashHeader } from "@/components/dashboard/dash-header";
import { Card } from "@/components/ui/misc";
import { MfaSetup, PasswordForm } from "@/components/dashboard/account-forms";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Сигурност" };

const EVENT_LABELS: Record<string, string> = {
  LOGIN_SUCCESS: "Успешен вход", LOGIN_FAILED: "Неуспешен опит за вход", PASSWORD_CHANGED: "Сменена парола", PASSWORD_RESET: "Възстановена парола",
  MFA_ENABLED: "Включена двуфакторна защита", MFA_DISABLED: "Изключена двуфакторна защита", EMAIL_CHANGED: "Сменен имейл", EMAIL_CHANGE_REQUESTED: "Заявка за смяна на имейл",
  SESSION_REVOKED: "Прекратена сесия", SESSIONS_REVOKED_OTHERS: "Прекратени други сесии", SESSIONS_REVOKED_ALL: "Изход от всички устройства", ACCOUNT_LOCKED: "Временно заключване след много опити",
  MFA_FAILED: "Грешен код за двуфакторна защита", DELETION_REQUESTED: "Заявка за изтриване",
};

export default async function SecurityPage() {
  const user = await requireUser("/dashboard/security");
  const events = await db.securityEvent.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 15 });
  const isAdmin = ["ADMIN", "OWNER"].includes(user.role);
  return (
    <>
      <DashHeader title="Сигурност" />
      <div className="space-y-6">
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-bold">Смяна на паролата</h2>
          <PasswordForm />
        </Card>
        <Card className="p-6">
          <h2 className="mb-1 text-lg font-bold">Двуфакторна защита (MFA)</h2>
          {isAdmin && !user.mfaEnabled && <p className="mb-3 text-sm font-semibold text-warning">Препоръчително за Вашата роля. В production е задължителна за администраторите.</p>}
          <div className="mt-3"><MfaSetup enabled={user.mfaEnabled} account={user.email} /></div>
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-bold">Последна активност по сигурността</h2>
          {events.length === 0 ? <p className="text-sm text-muted">Няма записани събития.</p> : (
            <ul className="divide-y divide-line text-[15px]">
              {events.map((e) => (
                <li key={e.id} className="flex justify-between gap-4 py-2.5">
                  <span>{EVENT_LABELS[e.type] ?? e.type}</span>
                  <span className="shrink-0 text-sm text-muted">{formatDateTime(e.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
