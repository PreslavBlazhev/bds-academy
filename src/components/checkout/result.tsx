import { notFound } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { Container } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { formatMoney, ORDER_STATUS_LABELS } from "@/lib/format";

export async function CheckoutResult({ orderId, expect, icon: Icon, tone, title, text }: { orderId?: string; expect: string; icon: LucideIcon; tone: string; title: string; text: string }) {
  const user = await requireUser("/dashboard/orders");
  const order = orderId ? await db.order.findUnique({ where: { id: orderId }, include: { items: { include: { course: { select: { slug: true } } } } } }) : null;
  if (!order || order.userId !== user.id) notFound();
  // Статусът идва от базата, не от адреса — отварянето на /success не дава достъп.
  const actual = order.status;
  const mismatch = actual !== expect && !(expect === "PAID" && actual === "PAID");
  const firstCourse = order.items.find((i) => i.course)?.course?.slug;
  return (
    <Container className="max-w-xl py-20 text-center">
      <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${tone}`}><Icon className="h-8 w-8" aria-hidden /></span>
      <h1 className="mt-6 text-3xl font-extrabold">{mismatch ? `Статус: ${ORDER_STATUS_LABELS[actual]}` : title}</h1>
      <p className="mt-3 text-muted">{mismatch ? "Текущият статус на поръчката се различава. Проверете „Моите поръчки“ за подробности." : text}</p>
      <p className="mt-6 text-sm text-muted tabular">Поръчка {order.number} · {formatMoney(order.totalCents)}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {actual === "PAID" && firstCourse && <LinkButton href={`/learn/${firstCourse}`} size="lg">Започни обучението</LinkButton>}
        {(actual === "FAILED" || actual === "CANCELLED") && <LinkButton href="/cart" size="lg">Опитай отново</LinkButton>}
        <LinkButton href="/dashboard/orders" variant="outline" size="lg">Моите поръчки</LinkButton>
      </div>
    </Container>
  );
}
