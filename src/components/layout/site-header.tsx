"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  BookOpen,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { buttonClass } from "@/components/ui/button";
import { MAIN_NAV, type NavGroup } from "@/components/layout/nav-config";
import { logoutAction } from "@/features/auth/actions";
import { cn } from "@/lib/cn";

export type HeaderUser = {
  firstName: string;
  lastName: string;
  email: string;
  isStaff: boolean;
  initials: string;
  avatarUrl: string | null;
};

type Props = {
  siteName: string;
  logoUrl: string | null;
  user: HeaderUser | null;
  cartCount: number;
  unread: number;
  hiddenNav: string[];
};

const NAV_ITEM =
  "relative inline-flex h-16 items-center gap-1 px-3 text-[15px] font-medium transition-colors duration-150 after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:transition-colors";
const NAV_IDLE = "text-blue-100 hover:text-white after:bg-transparent hover:after:bg-white/25";
const NAV_ACTIVE = "text-white after:bg-[#7fb0ff]";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Dropdown({ group, pathname }: { group: NavGroup; pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  const active = isActive(pathname, group.href) || group.children?.some((c) => isActive(pathname, c.href));

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) { setSeenPath(pathname); setOpen(false); }

  return (
    <li ref={ref} className="relative" onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        className={cn(NAV_ITEM, active ? NAV_ACTIVE : NAV_IDLE, open && "text-white")}
      >
        {group.label}
        <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")} aria-hidden />
      </button>
      <div
        className={cn(
          "absolute left-1/2 top-full z-50 w-[22rem] -translate-x-1/2 pt-1 transition-[opacity,transform] duration-200 ease-out",
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
        )}
      >
        <ul className="rounded-[var(--radius-card)] border border-line-strong bg-white p-2 shadow-[var(--shadow-lift)]">
          {group.children?.map((c) => (
            <li key={c.key}>
              <Link
                href={c.href}
                className={cn("block rounded-lg border-l-[3px] px-3 py-2.5 transition-colors hover:bg-tint", isActive(pathname, c.href) ? "border-brand bg-tint" : "border-transparent")}
              >
                <span className="block text-[15px] font-semibold text-ink">{c.label}</span>
                {c.description && <span className="block text-sm text-muted">{c.description}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

function UserMenu({ user, unread }: { user: HeaderUser; unread: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) { setSeenPath(pathname); setOpen(false); }
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Меню на профила"
        onClick={() => setOpen((o) => !o)}
        className="grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-white/35 bg-white/10 text-sm font-bold text-white transition-colors hover:bg-white/20"
      >
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          user.initials
        )}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-3 w-64 rounded-[var(--radius-card)] border border-line-strong bg-white p-2 shadow-[var(--shadow-lift)]">
          <div className="border-b border-line px-3 pb-3 pt-2">
            <p className="truncate font-semibold text-ink">
              {user.firstName} {user.lastName}
            </p>
            <p className="truncate text-sm text-muted">{user.email}</p>
          </div>
          <div className="py-1">
            {[
              { href: "/dashboard", label: "Табло", icon: LayoutDashboard },
              { href: "/dashboard/courses", label: "Моите курсове", icon: BookOpen },
              { href: "/dashboard/notifications", label: `Известия${unread ? ` (${unread})` : ""}`, icon: Bell },
              { href: "/dashboard/profile", label: "Профил", icon: User },
              { href: "/dashboard/settings", label: "Настройки", icon: Settings },
            ].map((i) => (
              <Link key={i.href} role="menuitem" href={i.href} className="flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] text-body hover:bg-surface hover:text-ink">
                <i.icon className="h-4 w-4 text-muted" aria-hidden />
                {i.label}
              </Link>
            ))}
            {user.isStaff && (
              <Link role="menuitem" href="/admin" className="flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-medium text-brand-hover hover:bg-tint">
                <Shield className="h-4 w-4" aria-hidden />
                Административен панел
              </Link>
            )}
          </div>
          <form action={logoutAction} className="border-t border-line pt-1">
            <button type="submit" role="menuitem" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[15px] text-body hover:bg-surface hover:text-ink">
              <LogOut className="h-4 w-4 text-muted" aria-hidden />
              Изход
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function SiteHeader({ siteName, logoUrl, user, cartCount, unread, hiddenNav }: Props) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const nav = MAIN_NAV.filter((g) => !hiddenNav.includes(g.key)).map((g) => ({
    ...g,
    children: g.children?.filter((c) => !hiddenNav.includes(c.key)),
  }));

  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) { setSeenPath(pathname); setMobileOpen(false); }
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    document.getElementById("mobile-nav")?.querySelector<HTMLElement>("a,button")?.focus();
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const cartLabel = `Количка${cartCount ? `, ${cartCount} ${cartCount === 1 ? "продукт" : "продукта"}` : ""}`;

  return (
    <header className="on-dark sticky top-0 z-40 border-b border-navy-line bg-navy text-white shadow-[0_2px_12px_-4px_rgb(10_25_45/0.45)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-navy">
        Към съдържанието
      </a>
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-5 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0 rounded-lg focus-visible:outline-white" aria-label={`${siteName} — начало`}>
          <span className="hidden sm:inline-flex">
            <Logo name={siteName} logoUrl={logoUrl} tone="light" />
          </span>
          <span className="sm:hidden">
            <Logo name={siteName} logoUrl={logoUrl} compact tone="light" />
          </span>
        </Link>

        <nav aria-label="Основна навигация" className="mx-auto hidden lg:block">
          <ul className="flex items-center gap-0.5">
            {nav.map((g) =>
              g.children?.length ? (
                <Dropdown key={g.key} group={g} pathname={pathname} />
              ) : (
                <li key={g.key}>
                  <Link
                    href={g.href}
                    aria-current={isActive(pathname, g.href) ? "page" : undefined}
                    className={cn(NAV_ITEM, isActive(pathname, g.href) ? NAV_ACTIVE : NAV_IDLE)}
                  >
                    {g.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          <Link href="/search" aria-label="Търсене" className="hidden h-10 w-10 place-items-center rounded-lg text-blue-100 transition-colors hover:bg-white/10 hover:text-white sm:grid">
            <Search className="h-5 w-5" aria-hidden />
          </Link>
          <Link href="/cart" aria-label={cartLabel} className="relative grid h-10 w-10 place-items-center rounded-lg text-blue-100 transition-colors hover:bg-white/10 hover:text-white">
            <ShoppingCart className="h-5 w-5" aria-hidden />
            {cartCount > 0 && (
              <span className="tabular absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#7fb0ff] px-1 text-[11px] font-bold text-navy">
                {cartCount}
              </span>
            )}
          </Link>
          {user ? (
            <>
              <Link href="/dashboard/courses" className="hidden h-10 items-center rounded-lg px-3 text-[15px] font-medium text-blue-100 hover:bg-white/10 hover:text-white xl:inline-flex">
                Моите курсове
              </Link>
              <Link
                href="/dashboard/notifications"
                aria-label={`Известия${unread ? `, ${unread} непрочетени` : ""}`}
                className="relative hidden h-10 w-10 place-items-center rounded-lg text-blue-100 transition-colors hover:bg-white/10 hover:text-white sm:grid"
              >
                <Bell className="h-5 w-5" aria-hidden />
                {unread > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#7fb0ff] ring-2 ring-navy" />}
              </Link>
              <div className="hidden lg:block">
                <UserMenu user={user} unread={unread} />
              </div>
            </>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link href="/login" className={buttonClass("ghost", "sm", "h-10 px-4 text-[15px] text-white hover:bg-white/10 hover:text-white")}>
                Вход
              </Link>
              <Link href="/register" className={buttonClass("primary", "sm", "btn-on-dark h-10 px-5 text-[15px]")}>
                Регистрация
              </Link>
            </div>
          )}
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-lg text-white hover:bg-white/10 focus-visible:outline-white lg:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            aria-label={mobileOpen ? "Затвори менюто" : "Отвори менюто"}
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? <X className="h-6 w-6" aria-hidden /> : <Menu className="h-6 w-6" aria-hidden />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div id="mobile-nav" className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto border-t-[3px] border-brand bg-white text-body lg:hidden" role="dialog" aria-modal="true" aria-label="Мобилно меню">
          <div className="mx-auto max-w-[1240px] px-5 pb-10 pt-4">
            {!user && (
              <div className="mb-4 grid grid-cols-2 gap-3">
                <Link href="/login" className={buttonClass("outline", "md")}>
                  Вход
                </Link>
                <Link href="/register" className={buttonClass("primary", "md")}>
                  Регистрация
                </Link>
              </div>
            )}
            <Link href="/search" className="mb-2 flex h-12 items-center gap-3 rounded-[var(--radius-control)] border border-line-strong bg-tint px-4 text-body">
              <Search className="h-5 w-5" aria-hidden /> Търси курсове, програми, статии…
            </Link>
            <ul className="divide-y divide-line">
              {nav.map((g) => (
                <li key={g.key}>
                  {g.children?.length ? (
                    <>
                      <button
                        type="button"
                        aria-expanded={expanded === g.key}
                        onClick={() => setExpanded((e) => (e === g.key ? null : g.key))}
                        className={cn(
                          "-mx-2 flex h-14 w-[calc(100%+1rem)] items-center justify-between border-l-[3px] px-2 text-left text-base font-semibold",
                          isActive(pathname, g.href) || g.children.some((c) => isActive(pathname, c.href)) ? "border-brand bg-tint text-brand-hover" : "border-transparent text-ink",
                        )}
                      >
                        {g.label}
                        <ChevronDown className={cn("h-5 w-5 text-muted transition-transform", expanded === g.key && "rotate-180")} aria-hidden />
                      </button>
                      {expanded === g.key && (
                        <ul className="pb-3">
                          {g.children.map((c) => (
                            <li key={c.key}>
                              <Link href={c.href} aria-current={isActive(pathname, c.href) ? "page" : undefined} className={cn("block rounded-lg border-l-[3px] px-3 py-2.5 text-[15px] hover:bg-tint", isActive(pathname, c.href) ? "border-brand bg-tint font-semibold text-ink" : "border-transparent text-body")}>
                                {c.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  ) : (
                    <Link href={g.href} aria-current={isActive(pathname, g.href) ? "page" : undefined} className={cn("-mx-2 flex h-14 items-center border-l-[3px] px-2 text-base font-semibold", isActive(pathname, g.href) ? "border-brand bg-tint text-brand-hover" : "border-transparent text-ink")}>
                      {g.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            {user && (
              <div className="mt-4 rounded-[var(--radius-card)] border border-line p-2">
                <p className="px-3 pb-2 pt-2 text-sm text-muted">
                  {user.firstName} {user.lastName}
                </p>
                {[
                  { href: "/dashboard", label: "Табло" },
                  { href: "/dashboard/courses", label: "Моите курсове" },
                  { href: "/dashboard/notifications", label: `Известия${unread ? ` (${unread})` : ""}` },
                  { href: "/dashboard/profile", label: "Профил и настройки" },
                  ...(user.isStaff ? [{ href: "/admin", label: "Административен панел" }] : []),
                ].map((l) => (
                  <Link key={l.href} href={l.href} className="block rounded-lg px-3 py-2.5 text-[15px] text-body hover:bg-surface">
                    {l.label}
                  </Link>
                ))}
                <form action={logoutAction}>
                  <button type="submit" className="block w-full rounded-lg px-3 py-2.5 text-left text-[15px] text-body hover:bg-surface">
                    Изход
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
