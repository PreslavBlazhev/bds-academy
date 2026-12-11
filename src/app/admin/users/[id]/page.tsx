import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader, KeyValue, Table, Td, Th } from "@/components/admin/admin-ui";
import { Alert, Badge, Card } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { requirePermission } from "@/lib/auth/current";
import { can, ROLE_LABELS, canAssignRole, type AppRole } from "@/lib/permissions";
import { db } from "@/lib/db";
import { accessStateOf } from "@/services/access";
import { adminResetPasswordAction, changeAccessAction, grantAccessAction, logoutUserAction, setRoleAction, setStatusAction } from "@/features/admin/user-actions";
import { formatDate, formatDateTime, formatMoney, ORDER_STATUS_LABELS } from "@/lib/format";

export const metadata = { title: "Потребител" };

const ACCESS_LABEL = { ACTIVE: "Активен", EXPIRED: "Изтекъл", REVOKED: "Прекратен", NONE: "—" } as const;
const SOURCE_LABEL: Record<string, string> = { PURCHASE: "Покупка", FREE_ENROLLMENT: "Безплатно записване", MANUAL: "Ръчно", BUNDLE: "Пакет" };
const EVENT_LABEL: Record<string, string> = { GRANTED: "Предоставен", EXTENDED: "Удължен", REVOKED: "Прекратен", RESTORED: "Възстановен", RENEWED: "Подновен" };

export default async function UserDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const actor = await requirePermission("users.view");
  const { id } = await params;
  const sp = await searchParams;
  const u = await db.user.findUnique({
    where: { id },
    include: {
      courseAccesses: { include: { course: { select: { id: true, title: true, slug: true } }, events: { orderBy: { createdAt: "desc" }, take: 5, include: { actor: { select: { firstName: true, lastName: true } } } } }, orderBy: { createdAt: "desc" } },
      courseProgress: { include: { course: { select: { title: true } } } },
      orders: { orderBy: { createdAt: "desc" }, take: 20 },
      certificates: { orderBy: { issuedAt: "desc" } },
      quizAttempts: { orderBy: { startedAt: "desc" }, take: 10, include: { quiz: { select: { title: true } } } },
      sessions: { where: { expiresAt: { gt: new Date() } }, select: { id: true } },
      securityEvents: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });
  if (!u) notFound();
  const courses = can(actor.role, "access.manage") ? await db.course.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { title: "asc" }, select: { id: true, title: true } }) : [];
  const canManage = can(actor.role, "users.manage") && (u.role !== "OWNER" || actor.role === "OWNER");
  const roles = (Object.keys(ROLE_LABELS) as AppRole[]).filter((r) => canAssignRole(actor.role, r, u.role as AppRole));
  return (
    <div className="max-w-5xl space-y-8">
      <AdminHeader back={{ href: "/admin/users", label: "Потребители" }} title={`${u.firstName} ${u.lastName}`} description={<span className="inline-flex flex-wrap items-center gap-2">{u.email}{u.isDemo && <Badge tone="warning">DEMO</Badge>}</span>} />
      {sp.notice && <Alert tone="success">{sp.notice.slice(0, 200)}</Alert>}
      {sp.error && <Alert tone="error">{sp.error.slice(0, 200)}</Alert>}

      <Card className="p-6">
        <KeyValue items={[
          ["Роля", ROLE_LABELS[u.role as AppRole]], ["Статус", u.status], ["Регистрация", formatDateTime(u.createdAt)], ["Последен вход", u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "—"],
          ["Имейл потвърден", u.emailVerifiedAt ? formatDate(u.emailVerifiedAt) : "Не"], ["Двуфакторна защита", u.mfaEnabledAt ? "Включена" : "Изключена"], ["Активни сесии", u.sessions.length], ["Неуспешни опити за вход", u.failedLoginCount],
        ]} />
        <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5">
          {roles.length > 1 && (
            <form action={setRoleAction} className="flex items-center gap-2">
              <input type="hidden" name="userId" value={u.id} />
              <label className="sr-only" htmlFor="role">Роля</label>
              <Select id="role" name="role" defaultValue={u.role} className="h-9 w-44">{roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</Select>
              <Button type="submit" variant="outline" size="sm">Смени ролята</Button>
            </form>
          )}
          {canManage && u.id !== actor.id && (
            <>
              <form action={setStatusAction}><input type="hidden" name="userId" value={u.id} /><input type="hidden" name="status" value={u.status === "ACTIVE" ? "BLOCKED" : "ACTIVE"} /><Button type="submit" variant={u.status === "ACTIVE" ? "danger" : "outline"} size="sm">{u.status === "ACTIVE" ? "Блокирай" : "Активирай"}</Button></form>
              <form action={adminResetPasswordAction}><input type="hidden" name="userId" value={u.id} /><Button type="submit" variant="ghost" size="sm">Изпрати връзка за нова парола</Button></form>
              <form action={logoutUserAction}><input type="hidden" name="userId" value={u.id} /><Button type="submit" variant="ghost" size="sm">Прекрати всички сесии</Button></form>
            </>
          )}
        </div>
      </Card>

      <section aria-labelledby="access">
        <h2 id="access" className="mb-3 text-lg font-bold">Достъп до курсове</h2>
        <div className="space-y-3">
          {u.courseAccesses.map((a) => {
            const st = accessStateOf(a);
            return (
              <Card key={a.id} className="p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <Link href={`/admin/courses/${a.course.id}`} className="font-semibold text-ink hover:underline">{a.course.title}</Link>
                  <Badge tone={st === "ACTIVE" ? "success" : st === "EXPIRED" ? "warning" : "danger"}>{ACCESS_LABEL[st]}</Badge>
                  <span className="text-sm text-muted">{SOURCE_LABEL[a.source]} · от {formatDate(a.startsAt)} · {a.expiresAt ? `до ${formatDate(a.expiresAt)}` : "неограничен"}</span>
                </div>
                {can(actor.role, "access.manage") && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <form action={changeAccessAction} className="flex items-center gap-2">
                      <input type="hidden" name="accessId" value={a.id} /><input type="hidden" name="op" value="extend" />
                      <label className="sr-only" htmlFor={`d-${a.id}`}>Дни</label>
                      <Input id={`d-${a.id}`} name="days" type="number" min={1} max={3650} placeholder="дни" className="h-9 w-24" />
                      <Input name="reason" placeholder="причина" className="h-9 w-48" aria-label="Причина" maxLength={300} />
                      <Button type="submit" variant="outline" size="sm">Удължи</Button>
                    </form>
                    {a.expiresAt && <form action={changeAccessAction}><input type="hidden" name="accessId" value={a.id} /><input type="hidden" name="op" value="unlimited" /><Button type="submit" variant="ghost" size="sm">Направи неограничен</Button></form>}
                    {st === "REVOKED" ? (
                      <form action={changeAccessAction}><input type="hidden" name="accessId" value={a.id} /><input type="hidden" name="op" value="restore" /><Button type="submit" variant="outline" size="sm">Възстанови</Button></form>
                    ) : (
                      <form action={changeAccessAction}><input type="hidden" name="accessId" value={a.id} /><input type="hidden" name="op" value="revoke" /><Button type="submit" variant="danger" size="sm">Прекрати</Button></form>
                    )}
                  </div>
                )}
                {a.events.length > 0 && (
                  <details className="mt-3 text-sm"><summary className="cursor-pointer text-muted">История ({a.events.length})</summary>
                    <ul className="mt-2 space-y-1 text-body">{a.events.map((e) => <li key={e.id}>{formatDateTime(e.createdAt)} — {EVENT_LABEL[e.action] ?? e.action}{e.newExpiresAt ? ` до ${formatDate(e.newExpiresAt)}` : ""}{e.reason ? ` · ${e.reason}` : ""}{e.actor ? ` · ${e.actor.firstName} ${e.actor.lastName}` : ""}</li>)}</ul>
                  </details>
                )}
              </Card>
            );
          })}
          {u.courseAccesses.length === 0 && <p className="text-sm text-muted">Няма достъп до курсове.</p>}
        </div>
        {can(actor.role, "access.manage") && (
          <form action={grantAccessAction} className="mt-4 grid gap-3 rounded-[var(--radius-card)] border border-dashed border-line-strong p-5 md:grid-cols-2">
            <input type="hidden" name="userId" value={u.id} />
            <p className="font-semibold md:col-span-2">Ръчно предоставяне на достъп</p>
            <label className="text-sm font-semibold">Курс<Select name="courseId" required className="mt-1">{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></label>
            <label className="text-sm font-semibold">Срок
              <Select name="mode" className="mt-1" defaultValue="course"><option value="course">Според настройките на курса</option><option value="unlimited">Неограничен</option><option value="days">Брой дни</option><option value="date">До дата</option></Select>
            </label>
            <label className="text-sm font-semibold">Брой дни (ако е избрано)<Input name="days" type="number" min={1} max={3650} className="mt-1" placeholder="30, 60, 90, 180, 365" /></label>
            <label className="text-sm font-semibold">Дата (ако е избрано)<Input name="date" type="datetime-local" className="mt-1" /></label>
            <label className="text-sm font-semibold md:col-span-2">Причина (задължително, остава в историята)<Input name="reason" required maxLength={300} className="mt-1" /></label>
            <div><Button type="submit">Предостави достъп</Button></div>
          </form>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="orders">
          <h2 id="orders" className="mb-3 text-lg font-bold">Поръчки</h2>
          <Table className="[&_table]:min-w-0">
            <thead><tr><Th>Номер</Th><Th>Статус</Th><Th>Сума</Th></tr></thead>
            <tbody>
              {u.orders.map((o) => <tr key={o.id}><Td><Link href={`/admin/orders/${o.id}`} className="font-semibold hover:underline">{o.number}</Link></Td><Td>{ORDER_STATUS_LABELS[o.status]}</Td><Td className="tabular">{formatMoney(o.totalCents)}</Td></tr>)}
              {u.orders.length === 0 && <tr><Td className="text-muted">Няма поръчки.</Td></tr>}
            </tbody>
          </Table>
        </section>
        <section aria-labelledby="progress">
          <h2 id="progress" className="mb-3 text-lg font-bold">Прогрес и резултати</h2>
          <Card className="divide-y divide-line">
            {u.courseProgress.map((p) => <div key={p.id} className="flex justify-between px-4 py-2.5 text-[14px]"><span>{p.course.title}</span><span className="font-semibold tabular">{p.percent}%</span></div>)}
            {u.quizAttempts.map((a) => <div key={a.id} className="flex justify-between px-4 py-2.5 text-[14px]"><span>Тест: {a.quiz.title}</span><span className="tabular">{a.scorePercent ?? "—"}%{a.passed ? " ✓" : ""}</span></div>)}
            {u.certificates.map((c) => <div key={c.id} className="flex justify-between px-4 py-2.5 text-[14px]"><span>Сертификат: {c.courseTitle}</span><span className="font-mono text-xs">{c.code}{c.revokedAt ? " (отменен)" : ""}</span></div>)}
            {u.courseProgress.length + u.quizAttempts.length + u.certificates.length === 0 && <p className="px-4 py-3 text-sm text-muted">Няма активност.</p>}
          </Card>
        </section>
      </div>

      {can(actor.role, "security.view") && (
        <section aria-labelledby="sec">
          <h2 id="sec" className="mb-3 text-lg font-bold">Събития по сигурността</h2>
          <Card className="divide-y divide-line">{u.securityEvents.map((e) => <div key={e.id} className="flex justify-between px-4 py-2 text-[14px]"><span>{e.type}</span><span className="text-muted">{formatDateTime(e.createdAt)}</span></div>)}{u.securityEvents.length === 0 && <p className="px-4 py-3 text-sm text-muted">Няма събития.</p>}</Card>
        </section>
      )}
    </div>
  );
}
