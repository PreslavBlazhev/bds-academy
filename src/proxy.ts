import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, PRIVATE_PREFIXES } from "@/lib/security/headers";

const SESSION_COOKIES = ["bds_session", "__Host-bds_session"];
const AUTH_REQUIRED = ["/dashboard", "/admin", "/checkout"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isDev = process.env.NODE_ENV !== "production";

  // Оптимистична проверка: без бисквитка за сесия → към вход (истинската проверка е на сървъра).
  const hasSession = SESSION_COOKIES.some((c) => request.cookies.has(c));
  const needsAuth = AUTH_REQUIRED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const publicCheckout = pathname.startsWith("/checkout/mock");
  if (needsAuth && !hasSession && !publicCheckout) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?returnTo=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce, {
    dev: isDev,
    analytics: {
      ga4: !!process.env.NEXT_PUBLIC_GA4_ID,
      gtm: !!process.env.NEXT_PUBLIC_GTM_ID,
      meta: !!process.env.NEXT_PUBLIC_META_PIXEL_ID,
    },
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-pathname", pathname);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()");
  if (!isDev) response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");

  const isPrivate = PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isPrivate) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|fonts/|brand/|images/|api/admin/upload|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)",
    },
  ],
};
