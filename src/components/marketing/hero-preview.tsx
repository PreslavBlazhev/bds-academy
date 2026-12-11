import { Check, FileText, Lock, Play } from "lucide-react";

/** Авторска визуализация на учебната среда (не е снимка): видео, прогрес и списък с уроци. */
export function HeroPreview() {
  const lessons = [
    { t: "Въведение и цел на курса", d: "4:12", s: "done" },
    { t: "Как да подредите задачите", d: "7:45", s: "done" },
    { t: "Практически пример", d: "9:30", s: "current" },
    { t: "Задача за упражнение", d: "5:00", s: "todo" },
    { t: "Проверка на знанията", d: "Тест", s: "locked" },
  ] as const;
  return (
    <div aria-hidden className="relative select-none">
      <div className="overflow-hidden rounded-[18px] border border-line-strong bg-white shadow-[0_2px_4px_rgb(22_52_87/0.06),0_28px_60px_-18px_rgb(22_52_87/0.38)] ring-4 ring-white/70">
        <div className="flex items-center justify-between border-b border-line-strong bg-surface px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          </div>
          <span className="text-xs font-medium text-muted">Пример на учебната среда</span>
        </div>
        <div className="grid sm:grid-cols-[1.45fr_1fr]">
          <div className="border-line p-4 sm:border-r">
            <div className="relative aspect-video overflow-hidden rounded-xl bg-navy">
              <div className="absolute inset-0 grid grid-cols-6 gap-px opacity-[0.07]">
                {Array.from({ length: 24 }).map((_, i) => (
                  <span key={i} className="bg-white" />
                ))}
              </div>
              <div className="absolute left-4 right-16 top-4">
                <p className="text-[11px] font-medium text-blue-200">Модул 2 · Урок 3</p>
                <p className="mt-1 font-display text-base font-bold text-white sm:text-lg">Практически пример</p>
              </div>
              <span className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white text-brand shadow-lg">
                <Play className="ml-0.5 h-5 w-5 fill-current" />
              </span>
              <div className="absolute inset-x-4 bottom-3">
                <div className="h-1 overflow-hidden rounded-full bg-white/25">
                  <div className="animate-fill h-full w-[42%] rounded-full bg-white" />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] text-blue-100 tabular">
                  <span>3:58</span>
                  <span>9:30</span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted">Прогрес в курса</p>
                <p className="font-display text-sm font-bold text-ink tabular">48% завършен</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-body">
                <FileText className="h-3.5 w-3.5 text-brand" /> Работен лист.pdf
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-tint">
              <div className="animate-fill h-full w-[48%] rounded-full bg-brand" />
            </div>
          </div>
          <ul className="hidden space-y-1 p-3 sm:block">
            {lessons.map((l, i) => (
              <li
                key={l.t}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] ${l.s === "current" ? "bg-tint font-semibold text-ink" : "text-body"}`}
                style={{ animationDelay: `${0.15 + i * 0.07}s` }}
              >
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                    l.s === "done" ? "bg-brand text-white" : l.s === "current" ? "border-2 border-brand" : "border border-line-strong text-muted"
                  }`}
                >
                  {l.s === "done" && <Check className="h-3 w-3" strokeWidth={3} />}
                  {l.s === "locked" && <Lock className="h-2.5 w-2.5" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{l.t}</span>
                <span className="text-[11px] text-body tabular">{l.d}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
