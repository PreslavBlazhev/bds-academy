import { AdminHeader } from "@/components/admin/admin-ui";
import { Badge, Card } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { env } from "@/lib/env";
import { getSettings } from "@/services/settings";
import { getProvider } from "@/lib/payments/providers";

export const metadata = { title: "Плащания и интеграции" };

function Row({ name, status, detail }: { name: string; status: "on" | "off" | "test"; detail: string }) {
  return (
    <div className="flex flex-wrap items-start gap-4 px-5 py-4">
      <div className="min-w-0 flex-1"><p className="font-semibold text-ink">{name}</p><p className="text-sm text-muted">{detail}</p></div>
      <Badge tone={status === "on" ? "success" : status === "test" ? "warning" : "neutral"}>{status === "on" ? "Активно" : status === "test" ? "Тестов режим" : "Не е конфигурирано"}</Badge>
    </div>
  );
}

export default async function Integrations() {
  await requirePermission("settings.operational");
  const e = env();
  const privacy = await getSettings("privacy");
  const mock = getProvider("mock");
  const stripe = getProvider("stripe");
  const bank = getProvider("bank_vpos");
  return (
    <div className="max-w-4xl space-y-8">
      <AdminHeader title="Плащания и интеграции" description="Ключовете се задават само чрез променливи на средата (.env) — никога в базата или в интерфейса." />
      <Card className="divide-y divide-line">
        <h2 className="px-5 pt-5 text-lg font-bold">Плащания</h2>
        <Row name="Тестово плащане (симулатор)" status={mock?.isAvailable() ? "test" : "off"} detail="Само за разработка. В production е изключено автоматично." />
        <Row name="Stripe" status={stripe?.isAvailable() ? "on" : "off"} detail="Подготвен интерфейс. Нужни: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET и реализация по docs/PAYMENTS.md." />
        <Row name="Банков виртуален POS" status={bank?.isAvailable() ? "on" : "off"} detail="Подготвен интерфейс за български банки. Нужни данни от банката (BANK_VPOS_*)." />
      </Card>
      <Card className="divide-y divide-line">
        <h2 className="px-5 pt-5 text-lg font-bold">Имейли</h2>
        <Row name="Изпращане на имейли" status={e.EMAIL_TRANSPORT === "smtp" && e.SMTP_HOST ? "on" : "test"} detail={e.EMAIL_TRANSPORT === "smtp" ? `SMTP: ${e.SMTP_HOST ?? "—"}` : "Локален режим — писмата се записват в storage/mail и се виждат в „Изпратени имейли“."} />
      </Card>
      <Card className="divide-y divide-line">
        <h2 className="px-5 pt-5 text-lg font-bold">Анализи (след съгласие за бисквитки)</h2>
        <Row name="Google Analytics 4" status={privacy.analyticsEnabled && privacy.ga4Id ? "on" : "off"} detail={privacy.ga4Id || "Въведете ID в Настройки → Анализи."} />
        <Row name="Google Tag Manager" status={privacy.analyticsEnabled && privacy.gtmId ? "on" : "off"} detail={privacy.gtmId || "Не е въведен."} />
        <Row name="Meta Pixel" status={privacy.analyticsEnabled && privacy.metaPixelId ? "on" : "off"} detail={privacy.metaPixelId || "Не е въведен."} />
      </Card>
    </div>
  );
}
