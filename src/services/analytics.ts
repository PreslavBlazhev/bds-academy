import "server-only";
import { db } from "@/lib/db";
import { sanitizeUtm } from "@/lib/analytics/utm";

export type FunnelEventType =
  | "LP_VIEW" | "COURSE_VIEW" | "CTA_CLICK" | "REGISTRATION" | "CHECKOUT_STARTED" | "PURCHASE" | "COURSE_STARTED" | "COURSE_COMPLETED";

/** Анонимно агрегирано събитие (без IP, без бисквитки, без потребителски идентификатори). */
export async function trackEvent(e: { type: FunnelEventType; landingPageId?: string; courseId?: string; utm?: Record<string, unknown>; valueCents?: number }) {
  try {
    const utm = sanitizeUtm(e.utm ?? null) ?? {};
    let campaignId: string | undefined;
    if (utm.utm_campaign) {
      const c = await db.campaign.findUnique({ where: { utmCampaign: utm.utm_campaign } });
      campaignId = c?.id;
    }
    if (!campaignId && e.landingPageId) {
      const lp = await db.landingPage.findUnique({ where: { id: e.landingPageId }, select: { campaignId: true } });
      campaignId = lp?.campaignId ?? undefined;
    }
    await db.campaignEvent.create({
      data: {
        type: e.type,
        landingPageId: e.landingPageId,
        campaignId,
        courseId: e.courseId,
        utmSource: utm.utm_source,
        utmMedium: utm.utm_medium,
        utmCampaign: utm.utm_campaign,
        utmContent: utm.utm_content,
        utmTerm: utm.utm_term,
        valueCents: e.valueCents,
      },
    });
  } catch (err) {
    console.error("trackEvent failed", err instanceof Error ? err.message : err);
  }
}
