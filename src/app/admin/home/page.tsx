import { AdminHeader } from "@/components/admin/admin-ui";
import { BrandImage, HomeForm } from "@/components/admin/settings-forms";
import { Card } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/current";
import { getSettings } from "@/services/settings";
import { mediaUrl } from "@/lib/media";

export const metadata = { title: "Начална страница" };

export default async function HomeSettingsPage() {
  await requirePermission("content.manage");
  const home = await getSettings("home");
  const { sections, heroImageKey, ...texts } = home;
  return (
    <div className="max-w-4xl space-y-8">
      <AdminHeader title="Начална страница" description="Текстове, бутони и подредба на секциите." actions={<LinkButton href="/" target="_blank" variant="outline" size="sm">Преглед</LinkButton>} />
      <Card className="p-6"><h2 className="mb-1 text-lg font-bold">Изображение в началото</h2><p className="mb-4 text-sm text-muted">По подразбиране се показва пример на учебната среда. Можете да го замените с реална снимка (16:10).</p><BrandImage kind="heroImage" url={mediaUrl(heroImageKey)} label="Изображение" /></Card>
      <Card className="p-6"><HomeForm values={texts as Record<string, string>} sections={sections} /></Card>
    </div>
  );
}
