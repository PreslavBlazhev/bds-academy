import { notFound } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, Globe } from "lucide-react";
import { AdminHeader, StatusBadge } from "@/components/admin/admin-ui";
import { Alert, Badge, Card } from "@/components/ui/misc";
import { Button, LinkButton } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { FunnelMetaForm, SectionForm } from "@/components/admin/funnel-forms";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { publishFunnelAction, sectionOpAction } from "@/features/admin/funnel-actions";
import { SECTION_TYPES, sectionDef } from "@/features/funnels/sections";
import { utcToSofiaLocal } from "@/lib/datetime";
import { formatDateTime } from "@/lib/format";
import { env } from "@/lib/env";

export const metadata = { title: "Редактор на фуния" };

export default async function FunnelEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requirePermission("marketing.manage");
  const { id } = await params;
  const sp = await searchParams;
  const lp = await db.landingPage.findUnique({ where: { id }, include: { sections: { orderBy: { sortOrder: "asc" } }, campaign: true } });
  if (!lp) notFound();
  const [courses, coupons, campaigns, counts] = await Promise.all([
    db.course.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.coupon.findMany({ where: { isActive: true }, orderBy: { code: "asc" }, select: { id: true, code: true } }),
    db.campaign.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.campaignEvent.groupBy({ by: ["type"], where: { landingPageId: lp.id }, _count: { _all: true } }),
  ]);
  const path = `/${lp.kind === "OFFER" ? "offers" : "lp"}/${lp.slug}`;
  const base = env().APP_URL.replace(/\/$/, "");
  const utmExample = `${base}${path}?utm_source=facebook&utm_medium=paid&utm_campaign=${lp.campaign?.utmCampaign ?? lp.slug}`;
  const changed = lp.publishedJson && lp.publishedAt && lp.updatedAt > lp.publishedAt;
  const c = (t: string) => counts.find((x) => x.type === t)?._count._all ?? 0;
  return (
    <div className="max-w-5xl space-y-8">
      <AdminHeader back={{ href: "/admin/funnels", label: "Фунии и оферти" }} title={lp.name} description={<span className="inline-flex flex-wrap items-center gap-2"><StatusBadge status={lp.status} /><span className="font-mono text-xs">{path}</span>{lp.isDemo && <Badge tone="warning">DEMO</Badge>}</span>}
        actions={<>
          <LinkButton href={`${path}?preview=1`} target="_blank" variant="outline" size="sm">Преглед на черновата</LinkButton>
          <form action={publishFunnelAction}><input type="hidden" name="id" value={lp.id} /><input type="hidden" name="op" value="publish" /><Button type="submit" size="sm"><Globe className="h-4 w-4" aria-hidden />{lp.status === "PUBLISHED" ? "Публикувай промените" : "Публикувай"}</Button></form>
        </>} />
      {sp.notice && <Alert tone="success">{sp.notice.slice(0, 200)}</Alert>}
      {sp.error && <Alert tone="error">{sp.error.slice(0, 200)}</Alert>}
      {changed && <Alert tone="info">Има промени след последното публикуване ({formatDateTime(lp.publishedAt!)}). Посетителите виждат публикуваната версия.</Alert>}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line-strong bg-line-strong md:grid-cols-5">
        {[["Посещения", "LP_VIEW"], ["Кликове", "CTA_CLICK"], ["Регистрации", "REGISTRATION"], ["Започнати плащания", "CHECKOUT_STARTED"], ["Покупки", "PURCHASE"]].map(([l, t]) => <div key={t} className="bg-white p-4"><dt className="text-xs text-muted">{l}</dt><dd className="mt-1 text-xl font-extrabold tabular">{c(t)}</dd></div>)}
      </dl>

      <Card className="p-6"><h2 className="mb-4 text-lg font-bold">Основни данни</h2>
        <FunnelMetaForm courses={courses.map((x) => ({ id: x.id, label: x.title }))} coupons={coupons.map((x) => ({ id: x.id, label: x.code }))} campaigns={campaigns.map((x) => ({ id: x.id, label: x.name }))}
          v={{ id: lp.id, name: lp.name, slug: lp.slug, kind: lp.kind, headline: lp.headline, subheadline: lp.subheadline ?? "", body: lp.body ?? "", courseId: lp.courseId ?? "", couponId: lp.couponId ?? "", campaignId: lp.campaignId ?? "", startsAt: lp.startsAt ? utcToSofiaLocal(lp.startsAt) : "", endsAt: lp.endsAt ? utcToSofiaLocal(lp.endsAt) : "", seoTitle: lp.seoTitle ?? "", seoDescription: lp.seoDescription ?? "" }} />
      </Card>

      <section aria-labelledby="secs" className="space-y-3">
        <h2 id="secs" className="text-lg font-bold">Секции</h2>
        {lp.sections.map((s, i) => (
          <Card key={s.id} className={`p-5 ${s.isHidden ? "opacity-70" : ""}`}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink">{sectionDef(s.type)?.label ?? s.type}</span>
              {s.isHidden && <Badge tone="neutral">Скрита</Badge>}
              <span className="flex-1" />
              {(["up", "down", "toggle"] as const).map((op) => (
                <form key={op} action={sectionOpAction}><input type="hidden" name="sectionId" value={s.id} /><input type="hidden" name="op" value={op} />
                  <button type="submit" disabled={(op === "up" && i === 0) || (op === "down" && i === lp.sections.length - 1)} className="grid h-8 w-8 place-items-center rounded-lg text-body hover:bg-surface disabled:opacity-30" aria-label={op === "up" ? "Премести нагоре" : op === "down" ? "Премести надолу" : s.isHidden ? "Покажи" : "Скрий"}>
                    {op === "up" ? <ArrowUp className="h-4 w-4" aria-hidden /> : op === "down" ? <ArrowDown className="h-4 w-4" aria-hidden /> : s.isHidden ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
                  </button>
                </form>
              ))}
              <form action={sectionOpAction}><input type="hidden" name="sectionId" value={s.id} /><input type="hidden" name="op" value="delete" /><ConfirmButton variant="ghost" size="sm" message="Секцията ще бъде премахната.">Изтрий</ConfirmButton></form>
            </div>
            <SectionForm id={s.id} type={s.type} title={s.title ?? ""} data={s.data} />
          </Card>
        ))}
        <form action={sectionOpAction} className="flex flex-wrap items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-line-strong p-4">
          <input type="hidden" name="landingPageId" value={lp.id} /><input type="hidden" name="op" value="add" />
          <label htmlFor="newtype" className="text-sm font-semibold">Добави секция</label>
          <Select id="newtype" name="type" className="h-9 w-56">{SECTION_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}</Select>
          <Button type="submit" variant="outline" size="sm">Добави</Button>
        </form>
      </section>

      <Card className="p-6">
        <h2 className="mb-2 text-lg font-bold">Адрес за реклами</h2>
        <p className="mb-3 text-sm text-muted">Пример с UTM параметри. Сменете utm_source и utm_medium според канала.</p>
        <code className="block overflow-x-auto rounded-lg bg-surface p-3 text-xs">{utmExample}</code>
      </Card>

      <Card className="flex flex-wrap gap-2 p-6">
        <form action={publishFunnelAction}><input type="hidden" name="id" value={lp.id} /><input type="hidden" name="op" value="duplicate" /><Button type="submit" variant="outline" size="sm">Дублирай</Button></form>
        {lp.status === "PUBLISHED" && <form action={publishFunnelAction}><input type="hidden" name="id" value={lp.id} /><input type="hidden" name="op" value="unpublish" /><Button type="submit" variant="outline" size="sm">Скрий от посетителите</Button></form>}
        {lp.status !== "ARCHIVED" && <form action={publishFunnelAction}><input type="hidden" name="id" value={lp.id} /><input type="hidden" name="op" value="archive" /><ConfirmButton variant="ghost" size="sm" message="Страницата ще бъде архивирана и няма да е достъпна.">Архивирай</ConfirmButton></form>}
      </Card>
    </div>
  );
}
