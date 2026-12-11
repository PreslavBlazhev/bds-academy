// Типове секции на landing страница и преобразуване на данните им. Чист модул (сървър + клиент).

export type SectionField = { name: string; label: string; kind: "text" | "textarea" | "lines" | "faq"; hint?: string; max?: number };
export type SectionTypeDef = { type: string; label: string; description: string; auto?: boolean; fields: SectionField[] };

export const SECTION_TYPES: SectionTypeDef[] = [
  { type: "TEXT", label: "Текст", description: "Свободен текст с форматиране (Markdown).", fields: [{ name: "body", label: "Текст", kind: "textarea", max: 6000 }] },
  { type: "PROBLEM", label: "Проблем", description: "Ситуации, в които посетителят се разпознава.", fields: [{ name: "items", label: "Твърдения (по едно на ред)", kind: "lines" }] },
  { type: "AUDIENCE", label: "За кого е", description: "Кой ще има полза от курса.", fields: [{ name: "items", label: "По един на ред", kind: "lines" }] },
  { type: "BENEFITS", label: "Ползи", description: "Какво ще получи курсистът.", fields: [{ name: "items", label: "Ползи (по една на ред)", kind: "lines" }] },
  { type: "CURRICULUM", label: "Учебна програма", description: "Попълва се автоматично от свързания курс.", auto: true, fields: [] },
  { type: "INCLUDES", label: "Какво включва", description: "Уроци, продължителност, достъп, сертификат — от курса.", auto: true, fields: [] },
  { type: "INSTRUCTOR", label: "Преподавател", description: "От профила на преподавателя на курса.", auto: true, fields: [] },
  { type: "FAQ", label: "Въпроси и отговори", description: "Въпрос на първия ред, отговор на следващите; празен ред между двойките.", fields: [{ name: "items", label: "Въпроси и отговори", kind: "faq" }] },
  { type: "PRICING", label: "Цена и записване", description: "Цената идва от курса (и промокода на страницата).", fields: [{ name: "note", label: "Бележка под цената", kind: "text", max: 200 }] },
  { type: "CTA", label: "Призив за действие", description: "Финален блок с бутон.", fields: [{ name: "text", label: "Текст", kind: "textarea", max: 300 }, { name: "button", label: "Текст на бутона", kind: "text", max: 40 }] },
];

export const sectionDef = (type: string) => SECTION_TYPES.find((s) => s.type === type);

export type SectionData = { items?: unknown; body?: string; note?: string; text?: string; button?: string };

export function parseSectionData(raw: string | null | undefined): SectionData {
  try {
    const v = JSON.parse(raw ?? "{}");
    return v && typeof v === "object" ? (v as SectionData) : {};
  } catch {
    return {};
  }
}

export const lines = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
export const faqItems = (v: unknown) =>
  Array.isArray(v) ? v.filter((x): x is { q: string; a: string } => !!x && typeof x === "object" && typeof (x as { q: unknown }).q === "string" && typeof (x as { a: unknown }).a === "string") : [];

/** Данни → текст за полето във формата. */
export function fieldToText(field: SectionField, data: SectionData): string {
  const v = (data as Record<string, unknown>)[field.name];
  if (field.kind === "lines") return lines(v).join("\n");
  if (field.kind === "faq") return faqItems(v).map((i) => `${i.q}\n${i.a}`).join("\n\n");
  return typeof v === "string" ? v : "";
}

/** Текст от формата → данни (с ограничения на дължината). */
export function textToField(field: SectionField, text: string): unknown {
  const t = text.replace(/\r/g, "");
  if (field.kind === "lines") return t.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20).map((l) => l.slice(0, 240));
  if (field.kind === "faq")
    return t.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).slice(0, 20).map((b) => {
      const [q, ...rest] = b.split("\n");
      return { q: q.trim().slice(0, 240), a: rest.join("\n").trim().slice(0, 1500) };
    }).filter((i) => i.q && i.a);
  return t.trim().slice(0, field.max ?? 2000);
}
