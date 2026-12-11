import { DashHeader } from "@/components/dashboard/dash-header";
import { Card } from "@/components/ui/misc";
import { EmailChangeForm, ProfileForm, ResendVerification } from "@/components/dashboard/account-forms";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/permissions";

export const metadata = { title: "Профил" };

export default async function ProfilePage() {
  const user = await requireUser("/dashboard/profile");
  const u = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { pendingEmail: true, createdAt: true } });
  return (
    <>
      <DashHeader title="Профил" />
      <div className="space-y-6">
        <Card className="p-6">
          <h2 className="mb-1 text-lg font-bold">Лични данни</h2>
          <p className="mb-5 text-sm text-muted">Името се използва и в сертификатите. Регистриран на {formatDate(u.createdAt)} · {ROLE_LABELS[user.role]}</p>
          <ProfileForm firstName={user.firstName} lastName={user.lastName} />
        </Card>
        <Card className="p-6">
          <h2 className="mb-1 text-lg font-bold">Имейл</h2>
          <p className="mb-5 text-sm text-muted">
            Текущ: <span className="font-semibold text-ink">{user.email}</span> · {user.emailVerified ? "потвърден" : <>непотвърден — <ResendVerification /></>}
          </p>
          <EmailChangeForm pendingEmail={u.pendingEmail} />
        </Card>
      </div>
    </>
  );
}
