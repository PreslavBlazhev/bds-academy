import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { CookieBanner, CookieSettingsButton } from "@/components/layout/cookie-banner";
import { FOOTER_NAV } from "@/components/layout/nav-config";
import { getSettings } from "@/services/settings";
import { mediaUrl } from "@/lib/media";

/** Минимален layout за рекламни страници: без главно меню, за да не разсейва. */
export default async function FunnelLayout({ children }: { children: React.ReactNode }) {
  const site = await getSettings("site");
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lift">Към съдържанието</a>
      <header className="on-dark border-b border-navy-line bg-navy">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center px-5 sm:px-8">
          <Link href="/" aria-label={`${site.name} — начало`} className="rounded-lg"><Logo name={site.name} logoUrl={mediaUrl(site.logoKey)} tone="light" /></Link>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="on-dark border-t border-white/10 bg-[#0f2640]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-5 gap-y-2 px-5 py-8 text-sm text-blue-100 sm:px-8">
          <span>© {new Date().getFullYear()} {site.name}</span>
          {FOOTER_NAV.legal.map((l) => <Link key={l.href} href={l.href} className="hover:text-white hover:underline">{l.label}</Link>)}
          <CookieSettingsButton className="text-left text-sm text-blue-100 underline-offset-4 hover:text-white hover:underline" />
        </div>
      </footer>
      <CookieBanner />
    </>
  );
}
