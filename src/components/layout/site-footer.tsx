import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { Facebook, Instagram, Linkedin, Youtube } from "@/components/shared/social-icons";
import { Logo } from "@/components/shared/logo";
import { Container } from "@/components/ui/misc";
import { FOOTER_NAV } from "@/components/layout/nav-config";
import { CookieSettingsButton } from "@/components/layout/cookie-banner";
import { NewsletterForm } from "@/components/marketing/newsletter-form";
import { getSettings } from "@/services/settings";
import { mediaUrl } from "@/lib/media";

export async function SiteFooter() {
  const [site, footer] = await Promise.all([getSettings("site"), getSettings("footer")]);
  const socials = [
    { href: site.social.facebook, label: "Facebook", icon: Facebook },
    { href: site.social.instagram, label: "Instagram", icon: Instagram },
    { href: site.social.youtube, label: "YouTube", icon: Youtube },
    { href: site.social.linkedin, label: "LinkedIn", icon: Linkedin },
  ].filter((s) => s.href);
  const year = new Date().getFullYear();


  return (
    <footer className="on-dark mt-24 bg-navy text-blue-100">
      <Container className="py-14">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div className="max-w-sm">
            <Logo name={site.name} logoUrl={mediaUrl(site.logoKey)} tone="light" />
            <p className="mt-4 text-[15px] text-blue-100">{footer.about}</p>
            <ul className="mt-6 space-y-2 text-[15px] text-white">
              {site.contactEmail && (
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#9cc2ff]" aria-hidden />
                  <a href={`mailto:${site.contactEmail}`} className="hover:underline">{site.contactEmail}</a>
                </li>
              )}
              {site.contactPhone && (
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-[#9cc2ff]" aria-hidden />
                  <a href={`tel:${site.contactPhone.replace(/\s/g, "")}`} className="hover:underline">{site.contactPhone}</a>
                </li>
              )}
              {site.address && (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-1 h-4 w-4 text-[#9cc2ff]" aria-hidden />
                  <span>{site.address}</span>
                </li>
              )}
            </ul>
            {socials.length > 0 && (
              <ul className="mt-6 flex gap-2" aria-label="Социални мрежи">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="grid h-10 w-10 place-items-center rounded-lg border border-white/25 text-white transition-colors hover:border-white hover:bg-white/10">
                      <s.icon className="h-4 w-4" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {footer.showNewsletter && (
              <div className="mt-8 rounded-[var(--radius-card)] border border-line-strong bg-white p-4 text-body">
                <NewsletterForm />
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-4">
            <Column title="Обучения" links={FOOTER_NAV.learn} />
            <Column title="Академията" links={FOOTER_NAV.academy} />
            <Column title="Помощ" links={FOOTER_NAV.help} />
            <Column title="Правни" links={FOOTER_NAV.legal} />
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-6 text-sm text-blue-100 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {site.companyName || site.name}. Всички права запазени.
          </p>
          <CookieSettingsButton className="text-left text-sm text-blue-100 underline-offset-4 hover:text-white hover:underline" />
        </div>
      </Container>
    </footer>
  );
}

function Column({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h2 className="text-sm font-semibold uppercase tracking-[0.06em] text-white">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-[15px] text-blue-100 transition-colors hover:text-white hover:underline">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
