import { AdminHeader, FilterBar } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, Card, EmptyState } from "@/components/ui/misc";
import { requirePermission } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { messageAction } from "@/features/admin/misc-actions";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Запитвания" };
const KIND: Record<string, string> = { CONTACT: "Контакт", BUSINESS: "Бизнес обучение", INSTRUCTOR_APPLICATION: "Кандидат-преподавател", PROGRAM_APPLICATION: "Кандидатура за програма", CAREERS: "Кариери" };
const STATUS: Record<string, string> = { NEW: "Ново", READ: "Прочетено", ANSWERED: "Отговорено", ARCHIVED: "Архивирано" };

export default async function Messages({ searchParams }: { searchParams: Promise<{ status?: string; kind?: string; error?: string }> }) {
  await requirePermission("messages.manage");
  const sp = await searchParams;
  const rows = await db.contactMessage.findMany({
    where: { ...(sp.status && sp.status in STATUS ? { status: sp.status as "NEW" } : { status: { not: "ARCHIVED" } }), ...(sp.kind && sp.kind in KIND ? { kind: sp.kind as "CONTACT" } : {}) },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <>
      <AdminHeader title="Запитвания" description="Съобщения от контактната форма, бизнес запитвания и кандидатури." />
      {sp.error && <Alert tone="error" className="mb-4">{sp.error.slice(0, 200)}</Alert>}
      <FilterBar>
        <Select name="status" defaultValue={sp.status ?? ""} className="h-10 w-48" aria-label="Статус"><option value="">Активни</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select name="kind" defaultValue={sp.kind ?? ""} className="h-10 w-56" aria-label="Вид"><option value="">Всички видове</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Button type="submit" variant="outline" size="sm" className="h-10">Филтрирай</Button>
      </FilterBar>
      {rows.length === 0 ? <EmptyState title="Няма запитвания" /> : (
        <div className="space-y-3">
          {rows.map((m) => {
            const meta = m.meta ? (JSON.parse(m.meta) as Record<string, string>) : null;
            return (
              <Card key={m.id} className="p-5">
                <details open={m.status === "NEW"}>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 [&::-webkit-details-marker]:hidden">
                    <Badge tone={m.status === "NEW" ? "brand" : "neutral"}>{STATUS[m.status]}</Badge>
                    <Badge tone="neutral">{KIND[m.kind]}</Badge>
                    <span className="font-semibold text-ink">{m.subject || "(без тема)"}</span>
                    <span className="text-sm text-muted">· {m.name} &lt;{m.email}&gt; · {formatDateTime(m.createdAt)}</span>
                  </summary>
                  <div className="mt-3 space-y-3">
                    {(m.phone || m.company) && <p className="text-sm text-muted">{[m.phone && `Тел.: ${m.phone}`, m.company && `Фирма: ${m.company}`].filter(Boolean).join(" · ")}</p>}
                    {meta && <p className="text-sm text-muted">{Object.entries(meta).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>}
                    <p className="whitespace-pre-wrap text-[15px] text-body">{m.message}</p>
                    {m.reply && <div className="rounded-lg bg-tint p-3 text-[14px]"><p className="font-semibold text-brand-deep">Отговор ({m.repliedAt ? formatDateTime(m.repliedAt) : ""})</p><p className="whitespace-pre-wrap">{m.reply}</p></div>}
                    <form action={messageAction} className="space-y-2">
                      <input type="hidden" name="messageId" value={m.id} /><input type="hidden" name="op" value="reply" />
                      <label className="sr-only" htmlFor={`r-${m.id}`}>Отговор</label>
                      <Textarea id={`r-${m.id}`} name="reply" rows={3} maxLength={5000} placeholder="Напишете отговор… (изпраща се по имейл)" />
                      <Button type="submit" size="sm">Изпрати отговор</Button>
                    </form>
                    <div className="flex gap-2">
                      {m.status === "NEW" && <form action={messageAction}><input type="hidden" name="messageId" value={m.id} /><input type="hidden" name="op" value="read" /><Button type="submit" variant="ghost" size="sm">Маркирай като прочетено</Button></form>}
                      {m.status !== "ARCHIVED" ? <form action={messageAction}><input type="hidden" name="messageId" value={m.id} /><input type="hidden" name="op" value="archive" /><Button type="submit" variant="ghost" size="sm">Архивирай</Button></form>
                        : <form action={messageAction}><input type="hidden" name="messageId" value={m.id} /><input type="hidden" name="op" value="reopen" /><Button type="submit" variant="ghost" size="sm">Върни</Button></form>}
                    </div>
                  </div>
                </details>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
