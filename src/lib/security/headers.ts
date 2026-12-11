// Изграждане на Content-Security-Policy. Чист модул (използва се от proxy и от тестовете).
export function buildCsp(nonce: string, opts: { dev: boolean; analytics?: { ga4?: boolean; gtm?: boolean; meta?: boolean } }) {
  const a = opts.analytics ?? {};
  const scriptExtra = [
    a.ga4 || a.gtm ? "https://www.googletagmanager.com" : "",
    a.meta ? "https://connect.facebook.net" : "",
  ].filter(Boolean);
  const connectExtra = [
    a.ga4 || a.gtm ? "https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com" : "",
    a.meta ? "https://www.facebook.com" : "",
  ].filter(Boolean);
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(opts.dev ? ["'unsafe-eval'"] : []), ...scriptExtra],
    // Inline style атрибутите (напр. ширина на прогрес лента) изискват 'unsafe-inline' за стилове.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://i.ytimg.com", "https://i.vimeocdn.com", ...(a.meta ? ["https://www.facebook.com"] : [])],
    "font-src": ["'self'"],
    "media-src": ["'self'", "blob:"],
    "frame-src": ["https://www.youtube-nocookie.com", "https://player.vimeo.com"],
    "connect-src": ["'self'", ...connectExtra, ...(opts.dev ? ["ws:", "wss:"] : [])],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "worker-src": ["'self'", "blob:"],
  };
  const parts = Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (!opts.dev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

export const PRIVATE_PREFIXES = ["/admin", "/dashboard", "/learn", "/checkout", "/cart", "/api", "/login", "/register", "/reset-password", "/forgot-password", "/verify-email"];
