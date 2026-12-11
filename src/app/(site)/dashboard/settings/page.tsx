import { Download } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { Card } from "@/components/ui/misc";
import { DeletionForms, PreferencesForm } from "@/components/dashboard/account-forms";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";

export const metadata = { title: "Настройки" };

export default async function SettingsPage() {
  const user = await requireUser("/dashboard/settings");
  const prefs = (await db.userPreference.findUnique({ where: { userId: user.id } })) ?? { emailNotifications: true, courseReminders: true, marketingEmails: false, autoplayNextLesson: false };
  return (
    <>
      <DashHeader title="Настройки" />
      <div className="space-y-6">
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-bold">Известия и имейли</h2>
          <PreferencesForm prefs={prefs} />
        </Card>
        <Card className="p-6">
          <h2 className="mb-1 text-lg font-bold">Вашите данни</h2>
          <p className="mb-4 text-sm text-muted">Изтеглете копие на личните си данни, курсовете, прогреса и поръчките във формат JSON.</p>
          <a href="/api/account/export" className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] border border-line-strong px-5 font-semibold text-ink hover:bg-surface"><Download className="h-4 w-4" aria-hidden /> Изтегли моите данни</a>
        </Card>
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-bold">Деактивиране и изтриване</h2>
          <DeletionForms />
        </Card>
      </div>
    </>
  );
}
