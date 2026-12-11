/** Валидира return URL: позволени са само относителни пътища в същия сайт. */
export function safeReturnTo(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback;
  const v = value.trim();
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return fallback;
  if (v.length > 512) return fallback;
  if (/[\u0000-\u001f]/.test(v)) return fallback;
  try {
    const url = new URL(v, "http://local.invalid");
    if (url.origin !== "http://local.invalid") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
