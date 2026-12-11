/**
 * SQLite LIKE е нечувствителен към главни/малки букви само за ASCII. За кирилица търсим
 * няколко варианта на заявката (както е въведена, с малки, с главна първа буква, с главни).
 */
export function caseVariants(q: string): string[] {
  const t = q.trim().slice(0, 80);
  if (!t) return [];
  const lower = t.toLocaleLowerCase("bg");
  return [...new Set([t, lower, lower.charAt(0).toLocaleUpperCase("bg") + lower.slice(1), t.toLocaleUpperCase("bg")])];
}

/** OR условие за Prisma: всяко поле × всеки вариант. */
export function containsAny(fields: string[], q: string) {
  const vs = caseVariants(q);
  return fields.flatMap((f) => vs.map((v) => ({ [f]: { contains: v } })));
}
