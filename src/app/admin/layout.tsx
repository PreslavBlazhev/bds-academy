import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { LogoMark } from "@/components/shared/logo";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { ADMIN_NAV } from "@/components/admin/admin-nav-config";
import { getSessionState } from "@/lib/auth/current";
import { can, ROLE_LABELS, type Permission } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { logoutAction } from "@/features/auth/actions";

export const metadata: Metadata = { title: { template: "%s · Админ · BDS Academy", default: "Администрация · BDS Academy" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const state = await getSessionState();
  if (state.mfaPending) redirect("/login/mfa?returnTo=/admin");
  const user = state.user;
  if (!user) redirect("/login?returnTo=/admin");
  if (!can(user.role, "admin.access")) redirect("/dashboard?forbidden=1");
  const allowed = (p: Permission | Permission[]) => (Array.isArray(p) ? p.some((x) => can(user.role, x)) : can(user.role, p));
  const groups = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => allowed(i.permission)) })).filter((g) => g.items.length);
  const mfaWarning = ["ADMIN", "OWNER"].includes(user.role) && !user.mfaEnabled;
  return (
    <div className="min-h-dvh bg-white">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lift">Към съдържанието</a>
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-white px-4">
        <Link href="/admin" className="flex items-center gap-2 font-display font-bold text-ink"><LogoMark className="h-7 w-7" /> <span className="hidden sm:inline">Администрация</span></Link>
        <div className="lg:hidden"><AdminSidebar groups={groups} /></div>
        <span className="flex-1" />
        <Link href="/" className="hidden items-center gap-1.5 text-sm text-body hover:text-ink sm:inline-flex" target="_blank">Към сайта <ExternalLink className="h-3.5 w-3.5" aria-hidden /></Link>
        <span className="hidden text-sm text-muted md:inline">{user.firstName} {user.lastName} · {ROLE_LABELS[user.role]}</span>
        <form action={logoutAction}><button type="submit" className="h-9 rounded-lg px-3 text-sm font-semibold text-body hover:bg-surface">Изход</button></form>
      </header>
      <div className="flex">
        <div className="hidden lg:flex"><AdminSidebar groups={groups} /></div>
        <main id="admin-main" className="min-w-0 flex-1 px-4 py-8 sm:px-8">
          {mfaWarning && (
            <div className="mb-6 rounded-[var(--radius-control)] border border-amber-200 bg-warning-tint px-4 py-3 text-sm text-warning">
              Двуфакторната защита не е включена за Вашия администраторски профил. <Link href="/dashboard/security" className="font-semibold underline">Включете я сега</Link>.
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
