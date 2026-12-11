// Описание на ресурсите в лекия CMS — общ редактор за прости обекти.
// Чист модул: използва се и от сървъра (валидация/запис), и от клиента (рендер на формата).
import type { Permission } from "@/lib/permissions";

export type FieldType = "text" | "slug" | "textarea" | "markdown" | "number" | "money" | "bool" | "select" | "datetime" | "list" | "relation" | "url";

export type FieldDef = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  max?: number;
  hint?: string;
  options?: { value: string; label: string }[];
  relation?: "category" | "course" | "instructor";
  wide?: boolean;
  from?: string; // за slug — от кое поле да се генерира
};

export type ResourceDef = {
  key: string;
  model: string;
  label: string;
  singular: string;
  permission: Permission;
  fields: FieldDef[];
  columns: { name: string; label: string; type?: "bool" | "date" | "status" | "money" | "enum" }[];
  titleField: string;
  search: string[];
  orderBy: Record<string, "asc" | "desc">[];
  publicPath?: (row: Record<string, unknown>) => string | null;
  idField?: string;
  defaults?: Record<string, unknown>;
};

export const STATUS_OPTIONS = [
  { value: "DRAFT", label: "Чернова" },
  { value: "PUBLISHED", label: "Публикувано" },
  { value: "HIDDEN", label: "Скрито" },
  { value: "ARCHIVED", label: "Архивирано" },
];

const status: FieldDef = { name: "status", label: "Статус", type: "select", options: STATUS_OPTIONS, required: true };
const seo: FieldDef[] = [
  { name: "seoTitle", label: "SEO заглавие", type: "text", max: 70 },
  { name: "seoDescription", label: "SEO описание", type: "textarea", max: 160 },
];

export const RESOURCES: ResourceDef[] = [
  {
    key: "categories", model: "category", label: "Категории", singular: "категория", permission: "categories.manage", titleField: "name",
    search: ["name", "slug"], orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    fields: [
      { name: "name", label: "Име", type: "text", required: true, max: 80 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "name", required: true },
      { name: "description", label: "Описание", type: "textarea", max: 400, wide: true },
      { name: "icon", label: "Икона", type: "select", options: ["megaphone", "handshake", "code", "sparkles", "rocket", "briefcase", "laptop", "chart"].map((v) => ({ value: v, label: v })) },
      { name: "sortOrder", label: "Подредба", type: "number" },
      { name: "isVisible", label: "Видима в сайта", type: "bool" },
    ],
    columns: [{ name: "name", label: "Име" }, { name: "slug", label: "Адрес" }, { name: "isVisible", label: "Видима", type: "bool" }],
    publicPath: (r) => `/categories/${r.slug}`,
    defaults: { isVisible: true, sortOrder: 0 },
  },
  {
    key: "instructors", model: "instructor", label: "Преподаватели", singular: "преподавател", permission: "courses.manage_all", titleField: "name",
    search: ["name", "slug"], orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    fields: [
      { name: "name", label: "Име", type: "text", required: true, max: 120 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "name", required: true },
      { name: "title", label: "Позиция / експертиза", type: "text", max: 160 },
      { name: "bio", label: "Биография", type: "textarea", max: 3000, wide: true },
      { name: "website", label: "Уебсайт", type: "url" },
      { name: "linkedin", label: "LinkedIn", type: "url" },
      { name: "sortOrder", label: "Подредба", type: "number" },
      { name: "isVisible", label: "Видим в сайта", type: "bool" },
    ],
    columns: [{ name: "name", label: "Име" }, { name: "title", label: "Позиция" }, { name: "isVisible", label: "Видим", type: "bool" }],
    publicPath: (r) => `/instructors/${r.slug}`,
    defaults: { isVisible: true },
  },
  {
    key: "events", model: "event", label: "Събития", singular: "събитие", permission: "events.manage", titleField: "title",
    search: ["title", "slug"], orderBy: [{ startsAt: "desc" }],
    fields: [
      { name: "title", label: "Заглавие", type: "text", required: true, max: 160 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true },
      { name: "kind", label: "Вид", type: "select", required: true, options: [{ value: "SEMINAR", label: "Семинар" }, { value: "WORKSHOP", label: "Практическо обучение" }, { value: "WEBINAR", label: "Уебинар" }, { value: "LIVE_CLASS", label: "Онлайн занятие" }] },
      status,
      { name: "summary", label: "Кратко описание", type: "textarea", required: true, max: 300, wide: true },
      { name: "description", label: "Пълно описание", type: "markdown", wide: true },
      { name: "startsAt", label: "Начало", type: "datetime", required: true },
      { name: "endsAt", label: "Край", type: "datetime" },
      { name: "isOnline", label: "Онлайн", type: "bool" },
      { name: "location", label: "Място", type: "text", max: 200 },
      { name: "meetingUrl", label: "Връзка за участие (вижда се само от записаните)", type: "url" },
      { name: "capacity", label: "Капацитет", type: "number" },
      { name: "priceCents", label: "Цена (EUR)", type: "money" },
      { name: "courseId", label: "Свързан курс", type: "relation", relation: "course" },
      { name: "instructorId", label: "Преподавател", type: "relation", relation: "instructor" },
    ],
    columns: [{ name: "title", label: "Заглавие" }, { name: "kind", label: "Вид", type: "enum" }, { name: "startsAt", label: "Начало", type: "date" }, { name: "status", label: "Статус", type: "status" }],
    publicPath: (r) => (r.kind === "WORKSHOP" ? `/workshops/${r.slug}` : `/seminars/${r.slug}`),
    defaults: { status: "DRAFT", kind: "SEMINAR", isOnline: true },
  },
  {
    key: "programs", model: "program", label: "Програми", singular: "програма", permission: "courses.manage_all", titleField: "title",
    search: ["title", "slug"], orderBy: [{ sortOrder: "asc" }],
    fields: [
      { name: "title", label: "Заглавие", type: "text", required: true, max: 160 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true },
      status,
      { name: "summary", label: "Кратко описание", type: "textarea", required: true, max: 300, wide: true },
      { name: "description", label: "Описание", type: "markdown", wide: true },
      { name: "outcomes", label: "Резултати (по един на ред)", type: "list", wide: true },
      { name: "audience", label: "За кого е (по един на ред)", type: "list", wide: true },
      { name: "applicationsOpen", label: "Приема кандидатури", type: "bool" },
      { name: "sortOrder", label: "Подредба", type: "number" },
    ],
    columns: [{ name: "title", label: "Заглавие" }, { name: "applicationsOpen", label: "Кандидатури", type: "bool" }, { name: "status", label: "Статус", type: "status" }],
    publicPath: (r) => `/programs/${r.slug}`,
    defaults: { status: "DRAFT" },
  },
  {
    key: "modules", model: "module", label: "Модули", singular: "модул", permission: "courses.manage_all", titleField: "title",
    search: ["title", "slug"], orderBy: [{ sortOrder: "asc" }],
    fields: [
      { name: "title", label: "Заглавие", type: "text", required: true, max: 160 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true },
      status,
      { name: "summary", label: "Кратко описание", type: "textarea", max: 300, wide: true },
      { name: "description", label: "Описание", type: "markdown", wide: true },
      { name: "sortOrder", label: "Подредба", type: "number" },
    ],
    columns: [{ name: "title", label: "Заглавие" }, { name: "status", label: "Статус", type: "status" }],
    publicPath: (r) => `/modules/${r.slug}`,
    defaults: { status: "DRAFT" },
  },
  {
    key: "coupons", model: "coupon", label: "Промокодове", singular: "промокод", permission: "coupons.manage", titleField: "code",
    search: ["code", "description"], orderBy: [{ createdAt: "desc" }],
    fields: [
      { name: "code", label: "Код", type: "text", required: true, max: 40, hint: "Латински букви и цифри; съхранява се с главни букви." },
      { name: "description", label: "Вътрешно описание", type: "text", max: 200 },
      { name: "discountType", label: "Вид отстъпка", type: "select", required: true, options: [{ value: "PERCENT", label: "Процент" }, { value: "FIXED", label: "Фиксирана сума (EUR)" }] },
      { name: "discountValue", label: "Стойност", type: "number", required: true, hint: "За процент: 1–100. За сума: в евроцентове (напр. 500 = 5,00 €)." },
      { name: "startsAt", label: "Валиден от", type: "datetime" },
      { name: "endsAt", label: "Валиден до", type: "datetime" },
      { name: "maxRedemptions", label: "Общ лимит на използвания", type: "number" },
      { name: "perUserLimit", label: "Лимит на потребител", type: "number" },
      { name: "minOrderCents", label: "Минимална поръчка (EUR)", type: "money" },
      { name: "appliesToAll", label: "Важи за всички курсове", type: "bool" },
      { name: "combinable", label: "Комбинира се с промоционална цена", type: "bool" },
      { name: "isActive", label: "Активен", type: "bool" },
    ],
    columns: [{ name: "code", label: "Код" }, { name: "discountType", label: "Вид", type: "enum" }, { name: "discountValue", label: "Стойност" }, { name: "redemptionCount", label: "Използван" }, { name: "isActive", label: "Активен", type: "bool" }],
    defaults: { discountType: "PERCENT", perUserLimit: 1, appliesToAll: true, isActive: true },
  },
  {
    key: "campaigns", model: "campaign", label: "Кампании", singular: "кампания", permission: "marketing.manage", titleField: "name",
    search: ["name", "utmCampaign"], orderBy: [{ createdAt: "desc" }],
    fields: [
      { name: "name", label: "Име", type: "text", required: true, max: 120 },
      { name: "utmCampaign", label: "utm_campaign", type: "text", max: 80, hint: "Събитията с този utm_campaign се отчитат към кампанията." },
      { name: "description", label: "Описание", type: "textarea", max: 500, wide: true },
      { name: "startsAt", label: "Начало", type: "datetime" },
      { name: "endsAt", label: "Край", type: "datetime" },
      { name: "isActive", label: "Активна", type: "bool" },
    ],
    columns: [{ name: "name", label: "Име" }, { name: "utmCampaign", label: "utm_campaign" }, { name: "isActive", label: "Активна", type: "bool" }],
    defaults: { isActive: true },
  },
  {
    key: "bundles", model: "bundle", label: "Пакети", singular: "пакет", permission: "bundles.manage", titleField: "title",
    search: ["title", "slug"], orderBy: [{ createdAt: "desc" }],
    fields: [
      { name: "title", label: "Заглавие", type: "text", required: true, max: 160 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true },
      status,
      { name: "priceCents", label: "Цена на пакета (EUR)", type: "money", required: true },
      { name: "description", label: "Описание", type: "markdown", wide: true },
    ],
    columns: [{ name: "title", label: "Заглавие" }, { name: "priceCents", label: "Цена", type: "money" }, { name: "status", label: "Статус", type: "status" }],
    defaults: { status: "DRAFT" },
  },
  {
    key: "pages", model: "page", label: "Страници", singular: "страница", permission: "content.manage", titleField: "title",
    search: ["title", "slug"], orderBy: [{ slug: "asc" }],
    fields: [
      { name: "title", label: "Заглавие", type: "text", required: true, max: 160 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true, hint: "Правни страници: terms, privacy, cookies, refund-policy, accessibility." },
      status,
      { name: "version", label: "Версия на документа", type: "text", max: 20 },
      { name: "summary", label: "Кратко описание", type: "textarea", max: 300, wide: true },
      { name: "body", label: "Съдържание (Markdown)", type: "markdown", required: true, wide: true },
      { name: "isTemplate", label: "Работен шаблон (показва предупреждение)", type: "bool" },
      { name: "showInFooter", label: "Във футъра", type: "bool" },
      ...seo,
    ],
    columns: [{ name: "title", label: "Заглавие" }, { name: "slug", label: "Адрес" }, { name: "isTemplate", label: "Шаблон", type: "bool" }, { name: "status", label: "Статус", type: "status" }],
    publicPath: (r) => `/${["terms", "privacy", "cookies", "refund-policy", "accessibility", "about", "business", "community", "become-instructor", "careers", "certificates"].includes(String(r.slug)) ? r.slug : `p/${r.slug}`}`,
    defaults: { status: "PUBLISHED", version: "1.0" },
  },
  {
    key: "posts", model: "post", label: "Блог и новини", singular: "публикация", permission: "content.manage", titleField: "title",
    search: ["title", "slug"], orderBy: [{ createdAt: "desc" }],
    fields: [
      { name: "title", label: "Заглавие", type: "text", required: true, max: 200 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true },
      { name: "type", label: "Вид", type: "select", required: true, options: [{ value: "BLOG", label: "Блог" }, { value: "NEWS", label: "Новина" }] },
      status,
      { name: "excerpt", label: "Резюме", type: "textarea", max: 300, wide: true },
      { name: "body", label: "Съдържание (Markdown)", type: "markdown", required: true, wide: true },
      { name: "authorName", label: "Автор", type: "text", max: 120 },
      { name: "categoryId", label: "Категория", type: "relation", relation: "category" },
      { name: "publishedAt", label: "Дата на публикуване", type: "datetime" },
      ...seo,
    ],
    columns: [{ name: "title", label: "Заглавие" }, { name: "type", label: "Вид", type: "enum" }, { name: "publishedAt", label: "Публикувана", type: "date" }, { name: "status", label: "Статус", type: "status" }],
    publicPath: (r) => `/${r.type === "NEWS" ? "news" : "blog"}/${r.slug}`,
    defaults: { status: "DRAFT", type: "BLOG" },
  },
  {
    key: "faqs", model: "fAQ", label: "Въпроси и отговори", singular: "въпрос", permission: "content.manage", titleField: "question",
    search: ["question"], orderBy: [{ group: "asc" }, { sortOrder: "asc" }],
    fields: [
      { name: "question", label: "Въпрос", type: "text", required: true, max: 300, wide: true },
      { name: "answer", label: "Отговор (Markdown)", type: "markdown", required: true, wide: true },
      { name: "group", label: "Група", type: "select", options: [{ value: "general", label: "Общи" }, { value: "payments", label: "Плащания" }, { value: "certificates", label: "Сертификати" }, { value: "access", label: "Достъп" }, { value: "technical", label: "Технически" }] },
      { name: "sortOrder", label: "Подредба", type: "number" },
      { name: "isVisible", label: "Видим", type: "bool" },
      { name: "onHome", label: "На началната страница", type: "bool" },
    ],
    columns: [{ name: "question", label: "Въпрос" }, { name: "group", label: "Група" }, { name: "onHome", label: "Начало", type: "bool" }, { name: "isVisible", label: "Видим", type: "bool" }],
    defaults: { isVisible: true, group: "general" },
  },
  {
    key: "banners", model: "banner", label: "Банери", singular: "банер", permission: "marketing.manage", titleField: "text",
    search: ["text"], orderBy: [{ createdAt: "desc" }],
    fields: [
      { name: "text", label: "Текст", type: "text", required: true, max: 200, wide: true },
      { name: "linkUrl", label: "Връзка", type: "url" },
      { name: "linkLabel", label: "Текст на връзката", type: "text", max: 40 },
      { name: "startsAt", label: "Показва се от", type: "datetime" },
      { name: "endsAt", label: "Показва се до", type: "datetime" },
      { name: "isActive", label: "Активен", type: "bool" },
    ],
    columns: [{ name: "text", label: "Текст" }, { name: "isActive", label: "Активен", type: "bool" }, { name: "endsAt", label: "До", type: "date" }],
  },
  {
    key: "partners", model: "partner", label: "Партньори", singular: "партньор", permission: "content.manage", titleField: "name",
    search: ["name"], orderBy: [{ sortOrder: "asc" }],
    fields: [
      { name: "name", label: "Име", type: "text", required: true, max: 120 },
      { name: "url", label: "Уебсайт", type: "url" },
      { name: "description", label: "Описание", type: "textarea", max: 500, wide: true },
      { name: "sortOrder", label: "Подредба", type: "number" },
      { name: "isVisible", label: "Видим", type: "bool" },
    ],
    columns: [{ name: "name", label: "Име" }, { name: "isVisible", label: "Видим", type: "bool" }],
    defaults: { isVisible: true },
  },
  {
    key: "resources", model: "resource", label: "Ресурси", singular: "ресурс", permission: "content.manage", titleField: "title",
    search: ["title", "slug"], orderBy: [{ createdAt: "desc" }],
    fields: [
      { name: "title", label: "Заглавие", type: "text", required: true, max: 160 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true },
      status,
      { name: "summary", label: "Кратко описание", type: "textarea", required: true, max: 300, wide: true },
      { name: "body", label: "Съдържание", type: "markdown", wide: true },
      { name: "externalUrl", label: "Външна връзка", type: "url" },
    ],
    columns: [{ name: "title", label: "Заглавие" }, { name: "status", label: "Статус", type: "status" }],
    publicPath: (r) => `/resources/${r.slug}`,
    defaults: { status: "DRAFT" },
  },
  {
    key: "jobs", model: "jobOpening", label: "Свободни позиции", singular: "позиция", permission: "content.manage", titleField: "title",
    search: ["title"], orderBy: [{ createdAt: "desc" }],
    fields: [
      { name: "title", label: "Позиция", type: "text", required: true, max: 160 },
      { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true },
      status,
      { name: "summary", label: "Кратко описание", type: "textarea", required: true, max: 300, wide: true },
      { name: "description", label: "Описание", type: "markdown", wide: true },
      { name: "location", label: "Локация", type: "text", max: 120 },
    ],
    columns: [{ name: "title", label: "Позиция" }, { name: "status", label: "Статус", type: "status" }],
    defaults: { status: "DRAFT" },
  },
  {
    key: "email-templates", model: "emailTemplate", label: "Имейл шаблони", singular: "шаблон", permission: "settings.operational", titleField: "name", idField: "key",
    search: ["name", "key"], orderBy: [{ key: "asc" }],
    fields: [
      { name: "name", label: "Име", type: "text", required: true, max: 120 },
      { name: "subject", label: "Тема", type: "text", required: true, max: 200, wide: true },
      { name: "body", label: "Текст", type: "textarea", required: true, max: 8000, wide: true, hint: "Променливи: {{firstName}}, {{courseTitle}}, {{link}}… Бутон: [[Текст|{{link}}]]" },
    ],
    columns: [{ name: "key", label: "Ключ" }, { name: "name", label: "Име" }, { name: "subject", label: "Тема" }],
  },
];

export function getResource(key: string) {
  return RESOURCES.find((r) => r.key === key) ?? null;
}
