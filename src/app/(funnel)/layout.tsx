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
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center px-5 sm:px-8">
          <Link href="/" aria-label={`${site.name} — начало`}><Logo name={site.name} logoUrl={mediaUrl(site.logoKey)} /></Link>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-5 gap-y-2 px-5 py-8 text-sm text-muted sm:px-8">
          <span>© {new Date().getFullYear()} {site.name}</span>
          {FOOTER_NAV.legal.map((l) => <Link key={l.href} href={l.href} className="hover:text-ink hover:underline">{l.label}</Link>)}
          <CookieSettingsButton />
        </div>
      </footer>
      <CookieBanner />
    </>
  );
}
