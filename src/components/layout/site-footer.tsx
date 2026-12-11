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
    <footer className="mt-24 border-t border-line bg-surface">
      <Container className="py-14">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div className="max-w-sm">
            <Logo name={site.name} logoUrl={mediaUrl(site.logoKey)} />
            <p className="mt-4 text-[15px] text-muted">{footer.about}</p>
            <ul className="mt-6 space-y-2 text-[15px] text-body">
              {site.contactEmail && (
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted" aria-hidden />
                  <a href={`mailto:${site.contactEmail}`} className="hover:text-brand-hover">{site.contactEmail}</a>
                </li>
              )}
              {site.contactPhone && (
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted" aria-hidden />
                  <a href={`tel:${site.contactPhone.replace(/\s/g, "")}`} className="hover:text-brand-hover">{site.contactPhone}</a>
                </li>
              )}
              {site.address && (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-1 h-4 w-4 text-muted" aria-hidden />
                  <span>{site.address}</span>
                </li>
              )}
            </ul>
            {socials.length > 0 && (
              <ul className="mt-6 flex gap-2" aria-label="Социални мрежи">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-white text-muted transition-colors hover:border-brand hover:text-brand">
                      <s.icon className="h-4 w-4" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {footer.showNewsletter && (
              <div className="mt-8">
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
        <div className="mt-12 flex flex-col gap-4 border-t border-line pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {site.companyName || site.name}. Всички права запазени.
          </p>
          <CookieSettingsButton />
        </div>
      </Container>
    </footer>
  );
}

function Column({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-[15px] text-muted transition-colors hover:text-brand-hover">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
