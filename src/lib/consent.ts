// Съгласие за бисквитки. Бисквитката bds_consent пази само избора (без идентификатори).
export const CONSENT_COOKIE = "bds_consent";
export type Consent = { analytics: boolean; marketing: boolean; v: number };

export function parseConsent(raw: string | undefined | null): Consent | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(decodeURIComponent(raw));
    if (typeof v !== "object" || v === null) return null;
    return { analytics: v.analytics === true, marketing: v.marketing === true, v: Number(v.v) || 1 };
  } catch {
    return null;
  }
}
