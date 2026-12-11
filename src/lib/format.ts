// Форматиране за български интерфейс. Датите се пазят в UTC и се показват в Europe/Sofia.
export const TIME_ZONE = "Europe/Sofia";
export const LOCALE = "bg-BG";

const eur = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR" });

export function formatMoney(cents: number): string {
  return eur.format(cents / 100);
}

export function formatPrice(cents: number, isFree = false): string {
  if (isFree || cents === 0) return "Безплатно";
  return formatMoney(cents);
}

export function formatDate(d: Date | string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  if (!d) return "—";
  return new Intl.DateTimeFormat(LOCALE, { timeZone: TIME_ZONE, ...opts }).format(new Date(d));
}

export function formatDateTime(d: Date | string | null | undefined) {
  return formatDate(d, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatShortDate(d: Date | string | null | undefined) {
  return formatDate(d, { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h > 0) return m > 0 ? `${h} ч ${m} мин` : `${h} ч`;
  if (m > 0) return `${m} мин`;
  return s > 0 ? `${s} сек` : "—";
}

export function formatClock(totalSeconds: number): string {
  const s = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, "0");
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

/** Правилно склонение за броими съществителни: plural(3, "урок", "урока") */
export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export const LEVEL_LABELS: Record<string, string> = {
  BEGINNER: "Начинаещи",
  INTERMEDIATE: "Средно напреднали",
  ADVANCED: "Напреднали",
};

export const FORMAT_LABELS: Record<string, string> = {
  SELF_PACED: "Онлайн, в удобно време",
  LIVE: "Онлайн на живо",
  HYBRID: "Смесено обучение",
};

export const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Чернова",
  PUBLISHED: "Публикуван",
  HIDDEN: "Скрит",
  ARCHIVED: "Архивиран",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Очаква плащане",
  PROCESSING: "Обработва се",
  PAID: "Платена",
  FAILED: "Неуспешна",
  CANCELLED: "Отказана",
  REFUNDED: "Възстановена",
  PARTIALLY_REFUNDED: "Частично възстановена",
};

export const EVENT_KIND_LABELS: Record<string, string> = {
  SEMINAR: "Семинар",
  WORKSHOP: "Практическо обучение",
  WEBINAR: "Уебинар",
  LIVE_CLASS: "Занятие на живо",
};

export function accessLabel(c: { isFree?: boolean; accessType: string; accessDays: number | null; accessEndsAt: Date | null }) {
  if (c.accessType === "DAYS" && c.accessDays) return `${c.accessDays} дни достъп`;
  if (c.accessType === "FIXED_DATE" && c.accessEndsAt) return `Достъп до ${formatDate(c.accessEndsAt)}`;
  return "Неограничен достъп";
}

export function slugify(input: string): string {
  const map: Record<string, string> = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
    н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sht",
    ъ: "a", ь: "y", ю: "yu", я: "ya",
  };
  return input
    .toLowerCase()
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "item";
}

export function parseJsonList(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const v = JSON.parse(value);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return value.split("\n").map((s) => s.trim()).filter(Boolean);
  }
}

export function initials(first: string, last: string) {
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}
