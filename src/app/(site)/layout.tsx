import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { CookieBanner } from "@/components/layout/cookie-banner";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { getCurrentUser } from "@/lib/auth/current";
import { getSettings } from "@/services/settings";
import { cartCount } from "@/services/cart";
import { unreadCount } from "@/services/notifications";
import { isStaff } from "@/lib/permissions";
import { initials } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [user, site, nav] = await Promise.all([getCurrentUser(), getSettings("site"), getSettings("nav")]);
  const [count, unread] = await Promise.all([cartCount(user?.id ?? null), user ? unreadCount(user.id) : Promise.resolve(0)]);
  return (
    <>
      <AnnouncementBar />
      <SiteHeader
        siteName={site.name}
        logoUrl={mediaUrl(site.logoKey)}
        cartCount={count}
        unread={unread}
        hiddenNav={nav.hidden}
        user={
          user
            ? {
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                isStaff: isStaff(user.role),
                initials: initials(user.firstName, user.lastName),
                avatarUrl: mediaUrl(user.avatarKey),
              }
            : null
        }
      />
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <SiteFooter />
      <CookieBanner />
    </>
  );
}
