// Преобразуване между UTC (база) и Europe/Sofia (интерфейс) без външни библиотеки.
export const TZ = "Europe/Sofia";

function tzOffsetMs(utcMs: number, timeZone = TZ) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - utcMs;
}

/** "2026-12-24T18:30" (местно време София) → Date (UTC). Невалиден вход → null. */
/** Момент преди N дни (UTC). */
export function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 86_400_000);
}

export function sofiaLocalToUtc(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0));
  const first = guess - tzOffsetMs(guess);
  const result = guess - tzOffsetMs(first); // втора итерация за преходите лятно/зимно време
  const d = new Date(result);
  return isNaN(d.getTime()) ? null : d;
}

/** Date (UTC) → "2026-12-24T18:30" за <input type="datetime-local"> в София. */
export function utcToSofiaLocal(date: Date | null | undefined): string {
  if (!date) return "";
  const s = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  return s.replace(" ", "T");
}
