import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingView } from "@/components/funnels/landing-view";
import { loadLanding } from "@/services/landing";
import { getCurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { getSettings } from "@/services/settings";
import { trackEvent } from "@/services/analytics";
import { UTM_KEYS } from "@/lib/analytics/utm";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function isPreview(sp: Record<string, unknown>) {
  if (sp.preview !== "1") return false;
  const u = await getCurrentUser();
  return !!u && can(u.role, "marketing.manage");
}

export function landingMetadata(kind: "LP" | "OFFER") {
  return async ({ params, searchParams }: Props): Promise<Metadata> => {
    const data = await loadLanding((await params).slug, kind, await isPreview(await searchParams));
    if (!data) return { title: "Страницата не е намерена" };
    const seo = await getSettings("seo");
    const noindex = data.lp.isDemo ? !seo.indexDemoContent : false;
    return {
      title: data.lp.seoTitle ?? data.content.headline,
      description: data.lp.seoDescription ?? data.content.subheadline ?? undefined,
      robots: noindex || (await searchParams).preview ? { index: false, follow: false } : undefined,
      alternates: { canonical: `/${kind === "OFFER" ? "offers" : "lp"}/${data.lp.slug}` },
    };
  };
}

export function landingPage(kind: "LP" | "OFFER") {
  return async function LandingPageRoute({ params, searchParams }: Props) {
    const { slug } = await params;
    const sp = await searchParams;
    const preview = await isPreview(sp);
    const data = await loadLanding(slug, kind, preview);
    if (!data) notFound();
    const utm = new URLSearchParams();
    for (const k of UTM_KEYS) if (typeof sp[k] === "string") utm.set(k, (sp[k] as string).slice(0, 100));
    if (!preview) await trackEvent({ type: "LP_VIEW", landingPageId: data.lp.id, courseId: data.lp.courseId ?? undefined, utm: Object.fromEntries(utm) });
    const base = `/${kind === "OFFER" ? "offers" : "lp"}/${slug}/start`;
    const startHref = utm.size ? `${base}?${utm}` : base;
    return <LandingView data={data} startHref={preview ? "#" : startHref} preview={preview} />;
  };
}
