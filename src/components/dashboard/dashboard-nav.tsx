"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, BookOpen, Calendar, Heart, LayoutDashboard, LineChart, Bell, Receipt, Settings, Shield, User, MonitorSmartphone } from "lucide-react";
import { cn } from "@/lib/cn";

const items = [
  { href: "/dashboard", label: "Общ преглед", icon: LayoutDashboard },
  { href: "/dashboard/courses", label: "Моите курсове", icon: BookOpen },
  { href: "/dashboard/progress", label: "Прогрес", icon: LineChart },
  { href: "/dashboard/certificates", label: "Сертификати", icon: Award },
  { href: "/dashboard/orders", label: "Поръчки", icon: Receipt },
  { href: "/dashboard/favorites", label: "Любими", icon: Heart },
  { href: "/dashboard/calendar", label: "Календар", icon: Calendar },
  { href: "/dashboard/notifications", label: "Известия", icon: Bell },
  { href: "/dashboard/profile", label: "Профил", icon: User },
  { href: "/dashboard/security", label: "Сигурност", icon: Shield },
  { href: "/dashboard/sessions", label: "Активни сесии", icon: MonitorSmartphone },
  { href: "/dashboard/settings", label: "Настройки", icon: Settings },
];

export function DashboardNav({ unread }: { unread: number }) {
  const path = usePathname();
  return (
    <nav aria-label="Табло" className="lg:overflow-hidden lg:rounded-[var(--radius-card)] lg:border lg:border-line-strong lg:bg-white lg:shadow-[var(--shadow-soft)]">
      <p className="hidden border-b border-line bg-navy px-4 py-3 text-xs font-bold uppercase tracking-[0.1em] text-[#9cc2ff] lg:block">Моето обучение</p>
      <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:p-2">
        {items.map((i) => {
          const active = i.href === "/dashboard" ? path === i.href : path.startsWith(i.href);
          return (
            <li key={i.href} className="shrink-0">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-2.5 rounded-lg border px-3 py-2 text-[15px] transition-colors lg:rounded-md lg:border-0 lg:border-l-[3px]", active ? "border-brand bg-tint font-bold text-brand-hover" : "border-line-strong bg-white text-body hover:bg-tint hover:text-ink lg:border-transparent")}
              >
                <i.icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className="whitespace-nowrap">{i.label}</span>
                {i.href === "/dashboard/notifications" && unread > 0 && (
                  <span className="ml-auto rounded-full bg-brand px-1.5 text-xs font-semibold text-white tabular">{unread}<span className="sr-only"> непрочетени</span></span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
