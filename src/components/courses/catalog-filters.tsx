"use client";

import { useRouter, usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { cn } from "@/lib/cn";

type Option = { value: string; label: string };
type Props = {
  values: Record<string, string | string[] | undefined>;
  categories: Option[];
  instructors: Option[];
  total: number;
  hideCategory?: boolean;
};

/** Избран падащ филтър: син контур и светлосин фон. */
const picked = (v: unknown) => (typeof v === "string" && v !== "" ? "border-brand bg-tint font-semibold" : "");
/** Избрана отметка/радио: удебелен тъмен текст и синя линия вляво. */
const CHOICE =
  "-mx-2 flex cursor-pointer items-center gap-2.5 rounded-md border-l-[3px] border-transparent px-2 py-1 text-[15px] text-body hover:bg-surface has-[:checked]:border-brand has-[:checked]:bg-tint has-[:checked]:font-semibold has-[:checked]:text-ink";
const GROUP = "border-t border-line px-5 py-4";
const GTITLE = "mb-2 block text-[13px] font-bold uppercase tracking-[0.06em] text-navy";

const LEVELS: Option[] = [
  { value: "BEGINNER", label: "Начинаещи" },
  { value: "INTERMEDIATE", label: "Средно напреднали" },
  { value: "ADVANCED", label: "Напреднали" },
];

/** Филтрите са обикновена GET форма (работи и без JavaScript); с JS се прилагат веднага. */
export function CatalogFilters({ values, categories, instructors, total, hideCategory }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const levels = ([] as string[]).concat(values.level ?? []);

  const submit = () => {
    const form = formRef.current;
    if (!form) return;
    const params = new URLSearchParams();
    new FormData(form).forEach((v, k) => {
      if (typeof v === "string" && v.trim() !== "") params.append(k, v);
    });
    params.delete("page");
    router.replace(`${pathname}${params.size ? `?${params}` : ""}`, { scroll: false });
  };

  const active = Object.entries(values).filter(([k, v]) => k !== "sort" && k !== "page" && v && (Array.isArray(v) ? v.length : true)).length;

  return (
    <form ref={formRef} method="get" onChange={(e) => { const t = e.target as unknown as HTMLInputElement; if (!(t.tagName === "INPUT" && (t.type === "search" || t.type === "number"))) submit(); }} onSubmit={(e) => { e.preventDefault(); submit(); }} className="overflow-hidden rounded-[var(--radius-card)] border border-line-strong bg-white shadow-[var(--shadow-card)] lg:sticky lg:top-20" role="search" aria-label="Филтри на каталога">
      <div className="flex items-center justify-between gap-3 border-b-[3px] border-brand bg-navy px-5 py-3 text-white">
        <p className="flex items-center gap-2 font-bold">
          <SlidersHorizontal className="h-4 w-4 text-[#9cc2ff]" aria-hidden /> Търсене и филтри
        </p>
        {active > 0 && <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-navy tabular">{active} избрани</span>}
      </div>
      <div className="px-5 pt-4 lg:hidden">
        <Button variant="outline" className="w-full" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="catalog-filters">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Филтри{active > 0 ? ` (${active})` : ""}
        </Button>
      </div>
      <div className="relative px-5 py-4">
        <label htmlFor="q" className="sr-only">Търсене в каталога</label>
        <Search className="pointer-events-none absolute left-8 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input id="q" type="search" name="q" defaultValue={(values.q as string) ?? ""} placeholder="Търсене по ключова дума" maxLength={80} className={cn("pl-10", picked(values.q))} />
      </div>
      <div id="catalog-filters" className={cn(!open && "hidden lg:block")}>
        {!hideCategory && (
          <div className={GROUP}>
            <label htmlFor="f-category" className={GTITLE}>Направление</label>
            <Select id="f-category" name="category" defaultValue={(values.category as string) ?? ""} className={picked(values.category)}>
              <option value="">Всички направления</option>
              {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </div>
        )}
        <fieldset className={GROUP}>
          <legend className={cn(GTITLE, "float-left w-full")}>Ниво</legend>
          <div className="clear-both space-y-0.5">
            {LEVELS.map((l) => (
              <label key={l.value} className={CHOICE}>
                <input type="checkbox" name="level" value={l.value} defaultChecked={levels.includes(l.value)} className="h-4 w-4 accent-[var(--color-brand)]" />
                {l.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className={GROUP}>
          <legend className={cn(GTITLE, "float-left w-full")}>Цена</legend>
          <div className="clear-both space-y-0.5">
            {[{ v: "", l: "Всички" }, { v: "free", l: "Безплатни" }, { v: "paid", l: "Платени" }].map((o) => (
              <label key={o.v} className={CHOICE}>
                <input type="radio" name="price" value={o.v} defaultChecked={((values.price as string) ?? "") === o.v} className="h-4 w-4 accent-[var(--color-brand)]" />
                {o.l}
              </label>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="minPrice" className="text-xs text-muted">От (€)</label>
              <Input id="minPrice" name="minPrice" type="number" min={0} max={100000} inputMode="numeric" defaultValue={(values.minPrice as string) ?? ""} className={cn("h-10", picked(values.minPrice))} />
            </div>
            <div>
              <label htmlFor="maxPrice" className="text-xs text-muted">До (€)</label>
              <Input id="maxPrice" name="maxPrice" type="number" min={0} max={100000} inputMode="numeric" defaultValue={(values.maxPrice as string) ?? ""} className={cn("h-10", picked(values.maxPrice))} />
            </div>
          </div>
        </fieldset>
        <div className={GROUP}>
          <label htmlFor="f-duration" className={GTITLE}>Продължителност</label>
          <Select id="f-duration" name="duration" defaultValue={(values.duration as string) ?? ""} className={picked(values.duration)}>
            <option value="">Всяка</option>
            <option value="short">До 2 часа</option>
            <option value="medium">2 – 10 часа</option>
            <option value="long">Над 10 часа</option>
          </Select>
        </div>
        <div className={GROUP}>
          <label htmlFor="f-status" className={GTITLE}>Статус</label>
          <Select id="f-status" name="status" defaultValue={(values.status as string) ?? ""} className={picked(values.status)}>
            <option value="">Всички</option>
            <option value="active">Активни</option>
            <option value="upcoming">Предстоящи</option>
            <option value="enrolling">На запис</option>
          </Select>
        </div>
        <div className={GROUP}>
          <label htmlFor="f-format" className={GTITLE}>Вид обучение</label>
          <Select id="f-format" name="format" defaultValue={(values.format as string) ?? ""} className={picked(values.format)}>
            <option value="">Всички</option>
            <option value="SELF_PACED">Онлайн, в удобно време</option>
            <option value="LIVE">Онлайн на живо</option>
            <option value="HYBRID">Смесено</option>
          </Select>
        </div>
        {instructors.length > 0 && (
          <div className={GROUP}>
            <label htmlFor="f-instructor" className={GTITLE}>Преподавател</label>
            <Select id="f-instructor" name="instructor" defaultValue={(values.instructor as string) ?? ""} className={picked(values.instructor)}>
              <option value="">Всички</option>
              {instructors.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </div>
        )}
        <div className={GROUP}>
        <label className={CHOICE}>
          <input type="checkbox" name="certificate" value="1" defaultChecked={values.certificate === "1"} className="h-4 w-4 accent-[var(--color-brand)]" />
          Само със сертификат
        </label>
        </div>
        <input type="hidden" name="sort" value={(values.sort as string) ?? ""} />
        <noscript>
          <div className="px-5 pb-4">
            <Button type="submit" className="w-full">Приложи филтрите</Button>
          </div>
        </noscript>
        {active > 0 && (
          <div className="border-t border-line bg-surface px-5 py-3">
            <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-hover hover:underline">
              <X className="h-4 w-4" aria-hidden /> Изчисти всички филтри
            </button>
          </div>
        )}
        <p className="sr-only" aria-live="polite">{total} резултата</p>
      </div>
    </form>
  );
}

export function SortSelect({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="sort" className="text-sm font-semibold text-body">Подреди по</label>
      <Select
        id="sort"
        value={value}
        className="h-10 w-auto min-w-[11rem] font-medium"
        onChange={(e) => {
          const params = new URLSearchParams(window.location.search);
          if (e.target.value) params.set("sort", e.target.value);
          else params.delete("sort");
          params.delete("page");
          router.replace(`${pathname}?${params}`, { scroll: false });
        }}
      >
        <option value="">Най-нови</option>
        <option value="popular">Най-популярни</option>
        <option value="price-asc">Цена (възходящо)</option>
        <option value="price-desc">Цена (низходящо)</option>
        <option value="start">Начална дата</option>
        <option value="alpha">Азбучен ред</option>
      </Select>
    </div>
  );
}
