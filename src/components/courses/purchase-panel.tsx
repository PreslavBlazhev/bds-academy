"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CheckCircle2, Eye, ShoppingCart, Timer } from "lucide-react";
import { addToCartAction, buyNowAction } from "@/features/cart/actions";
import { enrollFreeAction } from "@/features/courses/actions";
import { Button, LinkButton } from "@/components/ui/button";
import { Alert, Card } from "@/components/ui/misc";
import { FavoriteButton } from "@/components/courses/favorite-button";
import { formatDate, formatMoney } from "@/lib/format";

type Props = {
  course: {
    id: string; slug: string; isFree: boolean; isDemo: boolean; priceCents: number; basePriceCents: number; onSale: boolean;
    saleEndsAt: Date | null; accessText: string; imageUrl: string | null; includes: string[]; allowRepurchase: boolean;
  };
  access: "NONE" | "ACTIVE" | "EXPIRED" | "REVOKED";
  firstPreviewHref: string | null;
  favorite: boolean;
  loggedIn: boolean;
};

export function PurchasePanel({ course, access, firstPreviewHref, favorite }: Props) {
  const [state, addAction, adding] = useActionState(addToCartAction, {});
  const owned = access === "ACTIVE";
  const free = course.isFree || course.priceCents === 0;

  const renderPrice = () => (
    <div className="tabular">
      {free ? (
        <p className="font-display text-3xl font-extrabold text-success">Безплатно</p>
      ) : (
        <p className="flex items-baseline gap-3">
          <span className="font-display text-3xl font-extrabold text-ink">{formatMoney(course.priceCents)}</span>
          {course.onSale && <span className="text-lg text-muted line-through"><span className="sr-only">Стара цена: </span>{formatMoney(course.basePriceCents)}</span>}
        </p>
      )}
      {course.onSale && course.saleEndsAt && <p className="mt-1 text-sm text-brand-hover">Промоционалната цена е валидна до {formatDate(course.saleEndsAt)}</p>}
    </div>
  );

  const renderActions = (compact?: boolean) =>
    owned ? (
      <LinkButton href={`/learn/${course.slug}`} size="lg" className="w-full">Продължи обучението</LinkButton>
    ) : free ? (
      <form action={enrollFreeAction}>
        <input type="hidden" name="courseId" value={course.id} />
        <Button type="submit" size="lg" className="w-full">Запиши се безплатно</Button>
      </form>
    ) : access === "EXPIRED" && !course.allowRepurchase ? (
      <Alert tone="warning">Достъпът Ви е изтекъл. Подновяването на този курс не е разрешено.</Alert>
    ) : (
      <div className={compact ? "flex gap-2" : "space-y-2.5"}>
        <form action={buyNowAction} className={compact ? "flex-1" : undefined}>
          <input type="hidden" name="courseId" value={course.id} />
          <Button type="submit" size="lg" className="w-full">{access === "EXPIRED" ? "Поднови достъпа" : "Купи курса"}</Button>
        </form>
        {!compact && (
          <form action={addAction}>
            <input type="hidden" name="courseId" value={course.id} />
            <Button type="submit" variant="outline" size="lg" className="w-full" loading={adding}>
              <ShoppingCart className="h-4 w-4" aria-hidden /> Добави в количката
            </Button>
          </form>
        )}
      </div>
    );

  return (
    <>
      <Card className="overflow-hidden border-t-4 border-t-brand shadow-[var(--shadow-lift)]">
        {course.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={course.imageUrl} alt="" className="hidden aspect-[16/9] w-full border-b border-line object-cover lg:block" />
        )}
        <div className="space-y-5 p-6">
          {owned ? (
            <p className="flex items-center gap-2 font-semibold text-success"><CheckCircle2 className="h-5 w-5" aria-hidden /> Имате достъп до курса</p>
          ) : (
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.1em] text-brand">Цена на курса</p>
              {renderPrice()}
            </div>
          )}
          {access === "EXPIRED" && <Alert tone="warning">Достъпът Ви до курса е изтекъл. Прогресът Ви е запазен.</Alert>}
          {access === "REVOKED" && <Alert tone="warning">Достъпът Ви до курса е прекратен. Свържете се с нас при въпроси.</Alert>}
          {!owned && (
            <p className="flex items-center gap-2 rounded-lg bg-tint px-3 py-2 text-sm font-semibold text-navy">
              <Timer className="h-4 w-4 shrink-0 text-brand" aria-hidden /> {course.accessText}
            </p>
          )}
          {renderActions()}
          {state.message && <Alert tone="success">{state.message} <Link href="/cart" className="font-semibold underline">Към количката</Link></Alert>}
          {state.error && <Alert tone="error">{state.error}</Alert>}
          <div className="flex flex-wrap gap-2">
            {firstPreviewHref && !owned && (
              <LinkButton href={firstPreviewHref} variant="outline" size="sm" className="h-11 flex-1 px-4"><Eye className="h-4 w-4 text-success" aria-hidden /> Безплатен преглед</LinkButton>
            )}
            <FavoriteButton courseId={course.id} initial={favorite} />
          </div>
          <div className="border-t border-line pt-5">
            {owned && <p className="text-sm font-semibold text-ink">{course.accessText}</p>}
            {course.includes.length > 0 && (
              <ul className={owned ? "mt-3 space-y-2 text-sm text-body" : "space-y-2 text-sm text-body"}>
                {course.includes.map((i) => <li key={i} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />{i}</li>)}
              </ul>
            )}
            {course.isDemo && !free && <p className="mt-4 text-xs text-muted">Демо курс: плащането е само тестово, без реално таксуване.</p>}
          </div>
        </div>
      </Card>
      {/* Мобилен компактен бутон — не закрива съдържанието (body има padding-bottom чрез spacer) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-brand bg-white px-4 py-3 shadow-[0_-6px_20px_-8px_rgb(22_52_87/0.3)] lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-4">
          {!owned && <div className="shrink-0">{renderPrice()}</div>}
          <div className="flex-1">{renderActions(true)}</div>
        </div>
      </div>
      <div className="h-20 lg:hidden" aria-hidden />
    </>
  );
}
