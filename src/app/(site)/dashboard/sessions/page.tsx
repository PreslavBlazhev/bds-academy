import { Monitor, Smartphone } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { Card, Badge } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { logoutEverywhereAction, revokeOtherSessionsAction, revokeSessionAction } from "@/features/account/actions";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Активни сесии" };

function describe(ua: string | null) {
  if (!ua) return "Неизвестно устройство";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Браузър";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return `${browser}${os ? ` · ${os}` : ""}`;
}

export default async function SessionsPage() {
  const user = await requireUser("/dashboard/sessions");
  const sessions = await db.session.findMany({ where: { userId: user.id, expiresAt: { gt: new Date() }, revokedAt: null }, orderBy: { lastSeenAt: "desc" } });
  return (
    <>
      <DashHeader title="Активни сесии" description="Устройствата, на които сте влезли в профила си." />
      <Card className="divide-y divide-line">
        {sessions.map((s) => {
          const current = s.id === user.sessionId;
          const mobile = /Mobile|Android|iPhone/.test(s.userAgent ?? "");
          const Icon = mobile ? Smartphone : Monitor;
          return (
            <div key={s.id} className="flex flex-wrap items-center gap-4 p-5">
              <Icon className="h-6 w-6 shrink-0 text-muted" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{describe(s.userAgent)} {current && <Badge tone="brand" className="ml-1">Това устройство</Badge>}</p>
                <p className="text-sm text-muted">Последна активност {formatDateTime(s.lastSeenAt)} · вход {formatDateTime(s.createdAt)}{s.rememberMe ? " · запомнено" : ""}</p>
              </div>
              {!current && (
                <form action={revokeSessionAction}>
                  <input type="hidden" name="sessionId" value={s.id} />
                  <Button type="submit" variant="outline" size="sm">Прекрати</Button>
                </form>
              )}
            </div>
          );
        })}
      </Card>
      <div className="mt-6 flex flex-wrap gap-3">
        {sessions.length > 1 && <form action={revokeOtherSessionsAction}><Button type="submit" variant="outline">Изход от всички други устройства</Button></form>}
        <form action={logoutEverywhereAction}><Button type="submit" variant="danger">Изход от всички устройства</Button></form>
      </div>
    </>
  );
}
