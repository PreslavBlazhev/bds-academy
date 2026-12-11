import Link from "next/link";
import { Bell } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { markNotificationsReadAction } from "@/features/account/actions";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Известия" };

export default async function NotificationsPage() {
  const user = await requireUser("/dashboard/notifications");
  const items = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((i) => !i.readAt).length;
  return (
    <>
      <DashHeader
        title="Известия"
        actions={unread > 0 ? <form action={markNotificationsReadAction}><Button type="submit" variant="outline" size="sm">Маркирай всички като прочетени</Button></form> : null}
      />
      {items.length === 0 ? (
        <EmptyState icon={Bell} title="Нямате известия">Тук ще получавате съобщения за покупки, достъп, сертификати и нови уроци.</EmptyState>
      ) : (
        <ul className="divide-y divide-line rounded-[var(--radius-card)] border border-line">
          {items.map((n) => (
            <li key={n.id} className="flex gap-4 p-5">
              <span className={n.readAt ? "mt-2 h-2 w-2 shrink-0 rounded-full bg-transparent" : "mt-2 h-2 w-2 shrink-0 rounded-full bg-brand"} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className={n.readAt ? "text-[15px] text-body" : "text-[15px] font-semibold text-ink"}>{n.title}{!n.readAt && <span className="sr-only"> (непрочетено)</span>}</p>
                {n.body && <p className="mt-0.5 text-sm text-muted">{n.body}</p>}
                <p className="mt-1 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
              </div>
              <div className="flex shrink-0 items-start gap-2">
                {n.linkUrl?.startsWith("/") && <Link href={n.linkUrl} className="text-sm font-semibold text-brand-hover hover:underline">Отвори</Link>}
                {!n.readAt && (
                  <form action={markNotificationsReadAction}><input type="hidden" name="id" value={n.id} /><button type="submit" className="text-sm text-muted hover:text-ink">Прочетено</button></form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
