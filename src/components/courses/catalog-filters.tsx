"use client";

import { useRouter, usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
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
    <form ref={formRef} method="get" onChange={(e) => { const t = e.target as unknown as HTMLInputElement; if (!(t.tagName === "INPUT" && (t.type === "search" || t.type === "number"))) submit(); }} onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-6" role="search" aria-label="Филтри на каталога">
      <div className="flex gap-2 lg:hidden">
        <Button variant="outline" className="flex-1" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="catalog-filters">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Филтри{active > 0 ? ` (${active})` : ""}
        </Button>
      </div>
      <div className="relative">
        <label htmlFor="q" className="sr-only">Търсене в каталога</label>
        <Input id="q" type="search" name="q" defaultValue={(values.q as string) ?? ""} placeholder="Търсене по ключова дума" maxLength={80} />
      </div>
      <div id="catalog-filters" className={cn("space-y-6", !open && "hidden lg:block")}>
        {!hideCategory && (
          <div>
            <label htmlFor="f-category" className="mb-1.5 block text-sm font-semibold text-ink">Направление</label>
            <Select id="f-category" name="category" defaultValue={(values.category as string) ?? ""}>
              <option value="">Всички направления</option>
              {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </div>
        )}
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">Ниво</legend>
          <div className="space-y-2">
            {LEVELS.map((l) => (
              <label key={l.value} className="flex cursor-pointer items-center gap-2.5 text-[15px] text-body">
                <input type="checkbox" name="level" value={l.value} defaultChecked={levels.includes(l.value)} className="h-4 w-4 accent-[var(--color-brand)]" />
                {l.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink">Цена</legend>
          <div className="space-y-2">
            {[{ v: "", l: "Всички" }, { v: "free", l: "Безплатни" }, { v: "paid", l: "Платени" }].map((o) => (
              <label key={o.v} className="flex cursor-pointer items-center gap-2.5 text-[15px] text-body">
                <input type="radio" name="price" value={o.v} defaultChecked={((values.price as string) ?? "") === o.v} className="h-4 w-4 accent-[var(--color-brand)]" />
                {o.l}
              </label>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="minPrice" className="text-xs text-muted">От (€)</label>
              <Input id="minPrice" name="minPrice" type="number" min={0} max={100000} inputMode="numeric" defaultValue={(values.minPrice as string) ?? ""} className="h-10" />
            </div>
            <div>
              <label htmlFor="maxPrice" className="text-xs text-muted">До (€)</label>
              <Input id="maxPrice" name="maxPrice" type="number" min={0} max={100000} inputMode="numeric" defaultValue={(values.maxPrice as string) ?? ""} className="h-10" />
            </div>
          </div>
        </fieldset>
        <div>
          <label htmlFor="f-duration" className="mb-1.5 block text-sm font-semibold text-ink">Продължителност</label>
          <Select id="f-duration" name="duration" defaultValue={(values.duration as string) ?? ""}>
            <option value="">Всяка</option>
            <option value="short">До 2 часа</option>
            <option value="medium">2 – 10 часа</option>
            <option value="long">Над 10 часа</option>
          </Select>
        </div>
        <div>
          <label htmlFor="f-status" className="mb-1.5 block text-sm font-semibold text-ink">Статус</label>
          <Select id="f-status" name="status" defaultValue={(values.status as string) ?? ""}>
            <option value="">Всички</option>
            <option value="active">Активни</option>
            <option value="upcoming">Предстоящи</option>
            <option value="enrolling">На запис</option>
          </Select>
        </div>
        <div>
          <label htmlFor="f-format" className="mb-1.5 block text-sm font-semibold text-ink">Вид обучение</label>
          <Select id="f-format" name="format" defaultValue={(values.format as string) ?? ""}>
            <option value="">Всички</option>
            <option value="SELF_PACED">Онлайн, в удобно време</option>
            <option value="LIVE">Онлайн на живо</option>
            <option value="HYBRID">Смесено</option>
          </Select>
        </div>
        {instructors.length > 0 && (
          <div>
            <label htmlFor="f-instructor" className="mb-1.5 block text-sm font-semibold text-ink">Преподавател</label>
            <Select id="f-instructor" name="instructor" defaultValue={(values.instructor as string) ?? ""}>
              <option value="">Всички</option>
              {instructors.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </div>
        )}
        <label className="flex cursor-pointer items-center gap-2.5 text-[15px] text-body">
          <input type="checkbox" name="certificate" value="1" defaultChecked={values.certificate === "1"} className="h-4 w-4 accent-[var(--color-brand)]" />
          Само със сертификат
        </label>
        <input type="hidden" name="sort" value={(values.sort as string) ?? ""} />
        <noscript>
          <Button type="submit" className="w-full">Приложи филтрите</Button>
        </noscript>
        {active > 0 && (
          <button type="button" onClick={() => router.replace(pathname, { scroll: false })} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-hover hover:underline">
            <X className="h-4 w-4" aria-hidden /> Изчисти филтрите
          </button>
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
      <label htmlFor="sort" className="text-sm text-muted">Подреди по</label>
      <Select
        id="sort"
        value={value}
        className="h-10 w-auto min-w-[11rem]"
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
