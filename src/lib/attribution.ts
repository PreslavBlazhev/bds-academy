import "server-only";
import { cookies } from "next/headers";
import { sanitizeUtm, type Utm } from "@/lib/analytics/utm";
import { CONSENT_COOKIE, parseConsent } from "@/lib/consent";

/**
 * Атрибуция на оферта: пазим коя landing page е довела потребителя (нужно за запазване на офертата
 * при регистрация/вход). UTM параметрите се пазят САМО при дадено съгласие за аналитични бисквитки.
 */
export const ATTR_COOKIE = "bds_attr";
export type Attribution = { lp?: string; offer?: string; utm?: Utm };

export async function readAttribution(): Promise<Attribution | null> {
  const raw = (await cookies()).get(ATTR_COOKIE)?.value;
  if (!raw) return null;
  try {
    const v = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    return {
      lp: typeof v.lp === "string" ? v.lp.slice(0, 40) : undefined,
      offer: typeof v.offer === "string" ? v.offer.slice(0, 80) : undefined,
      utm: sanitizeUtm(v.utm) ?? undefined,
    };
  } catch {
    return null;
  }
}

/** Само в Server Actions / Route Handlers. */
export async function writeAttribution(a: Attribution) {
  const store = await cookies();
  const consent = parseConsent(store.get(CONSENT_COOKIE)?.value);
  const value: Attribution = { lp: a.lp, offer: a.offer, utm: consent?.analytics ? a.utm : undefined };
  store.set(ATTR_COOKIE, Buffer.from(JSON.stringify(value)).toString("base64url"), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}
