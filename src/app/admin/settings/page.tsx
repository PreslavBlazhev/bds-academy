import { AdminHeader } from "@/components/admin/admin-ui";
import { BrandImage, NavForm, SettingsGroupForm } from "@/components/admin/settings-forms";
import { Card } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { getSettings } from "@/services/settings";
import { SETTING_GROUPS } from "@/features/admin/settings-defs";
import { MAIN_NAV } from "@/components/layout/nav-config";
import { mediaUrl } from "@/lib/media";

export const metadata = { title: "Настройки" };

function flatten(o: Record<string, unknown>, prefix = ""): Record<string, string | boolean | number> {
  const out: Record<string, string | boolean | number> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === "object" && !Array.isArray(v)) Object.assign(out, flatten(v as Record<string, unknown>, `${prefix}${k}.`));
    else if (typeof v !== "object") out[`${prefix}${k}`] = v as string | boolean | number;
  }
  return out;
}

export default async function SettingsPage() {
  const user = await requirePermission("settings.operational");
  const groups = SETTING_GROUPS.filter((g) => !g.sensitive || can(user.role, "settings.sensitive"));
  const values = Object.fromEntries(await Promise.all(groups.map(async (g) => [g.key, flatten((await getSettings(g.key)) as Record<string, unknown>)] as const)));
  const [site, nav] = await Promise.all([getSettings("site"), getSettings("nav")]);
  const navItems = MAIN_NAV.flatMap((g) => [{ id: g.key, label: g.label }, ...(g.children ?? []).map((c) => ({ id: c.key, label: `${g.label} → ${c.label}` }))]);
  return (
    <div className="max-w-4xl space-y-8">
      <AdminHeader title="Настройки" description="Промените се отразяват в сайта веднага след запазване." />
      <Card className="p-6"><h2 className="mb-1 text-lg font-bold">Лого</h2><p className="mb-4 text-sm text-muted">PNG/JPG/WebP с прозрачен или бял фон. Без SVG (по съображения за сигурност).</p><BrandImage kind="logo" url={mediaUrl(site.logoKey)} label="Лого" /></Card>
      {groups.map((g) => (
        <Card key={g.key} className="p-6">
          <h2 className="text-lg font-bold">{g.title}</h2>
          {g.description && <p className="mb-4 mt-1 text-sm text-muted">{g.description}</p>}
          <div className={g.description ? "" : "mt-4"}><SettingsGroupForm group={g} values={values[g.key]} /></div>
        </Card>
      ))}
      <Card className="p-6"><h2 className="mb-3 text-lg font-bold">Главно меню</h2><NavForm items={navItems} hidden={nav.hidden} /></Card>
    </div>
  );
}
