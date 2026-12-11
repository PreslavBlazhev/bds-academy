// Валидиране на UTM параметри: само безопасни символи и ограничена дължина.
export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type Utm = Partial<Record<(typeof UTM_KEYS)[number], string>>;

const SAFE = /^[\p{L}\p{N} ._\-+:/]{1,100}$/u;

export function sanitizeUtm(input: Record<string, unknown> | URLSearchParams | null | undefined): Utm | null {
  if (!input) return null;
  const get = (k: string) => (input instanceof URLSearchParams ? input.get(k) : (input as Record<string, unknown>)[k]);
  const out: Utm = {};
  for (const k of UTM_KEYS) {
    const v = get(k);
    if (typeof v !== "string") continue;
    const t = v.trim().slice(0, 100);
    if (t && SAFE.test(t)) out[k] = t;
  }
  return Object.keys(out).length ? out : null;
}
