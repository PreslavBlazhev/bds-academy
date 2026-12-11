import type { FieldDef } from "@/features/admin/resource-defs";

export const COURSE_TABS = [
  { key: "basic", label: "Основни" },
  { key: "curriculum", label: "Учебна програма" },
  { key: "pricing", label: "Цена и достъп" },
  { key: "media", label: "Изображение и FAQ" },
  { key: "quizzes", label: "Тестове" },
  { key: "certificate", label: "Сертификат" },
  { key: "publish", label: "SEO и публикуване" },
] as const;
export type CourseTab = (typeof COURSE_TABS)[number]["key"];

/** Табове, които преподавател с възложен курс може да редактира. Цени и публикуване — само администратор. */
export const INSTRUCTOR_TABS: CourseTab[] = ["basic", "curriculum", "media", "quizzes"];

const opts = (o: Record<string, string>) => Object.entries(o).map(([value, label]) => ({ value, label }));

export const COURSE_FIELDS: Partial<Record<CourseTab, FieldDef[]>> = {
  basic: [
    { name: "title", label: "Заглавие", type: "text", required: true, max: 160, wide: true },
    { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true, hint: "Част от адреса: /courses/<slug>" },
    { name: "categoryId", label: "Категория", type: "relation", relation: "category" },
    { name: "shortDescription", label: "Кратко описание", type: "textarea", required: true, max: 300, wide: true, hint: "Показва се в каталога и в резултатите от търсачки." },
    { name: "description", label: "Пълно описание", type: "markdown", wide: true },
    { name: "level", label: "Ниво", type: "select", required: true, options: opts({ BEGINNER: "Начинаещи", INTERMEDIATE: "Средно напреднали", ADVANCED: "Напреднали" }) },
    { name: "format", label: "Формат", type: "select", required: true, options: opts({ SELF_PACED: "Онлайн, в удобно време", LIVE: "Онлайн на живо", HYBRID: "Хибриден" }) },
    { name: "language", label: "Език", type: "select", required: true, options: opts({ bg: "Български", en: "Английски" }) },
    { name: "durationMinutes", label: "Продължителност (минути, по избор)", type: "number", hint: "Ако е празно, се изчислява от уроците." },
    { name: "startsAt", label: "Начална дата (по избор)", type: "datetime" },
    { name: "enrollmentEndsAt", label: "Краен срок за записване", type: "datetime" },
    { name: "audience", label: "За кого е (по един на ред)", type: "list", wide: true },
    { name: "prerequisites", label: "Предварителни изисквания (по един на ред)", type: "list", wide: true },
    { name: "outcomes", label: "Какво ще научите (по един на ред)", type: "list", wide: true },
    { name: "skills", label: "Умения (по едно на ред)", type: "list", wide: true },
    { name: "includes", label: "Какво включва (по едно на ред)", type: "list", wide: true },
    { name: "completionRule", label: "Условие за завършване (текст)", type: "text", max: 300, wide: true },
    { name: "isFeatured", label: "Препоръчан на началната страница", type: "bool" },
  ],
  pricing: [
    { name: "isFree", label: "Безплатен курс", type: "bool" },
    { name: "priceCents", label: "Цена (EUR)", type: "money", hint: "Цените се въвеждат с ДДС, ако сте регистрирани по ДДС." },
    { name: "salePriceCents", label: "Промоционална цена (EUR)", type: "money" },
    { name: "saleStartsAt", label: "Промоция от", type: "datetime" },
    { name: "saleEndsAt", label: "Промоция до", type: "datetime" },
    { name: "accessType", label: "Срок на достъп", type: "select", required: true, options: opts({ UNLIMITED: "Неограничен", DAYS: "Брой дни от покупката", FIXED_DATE: "До конкретна дата" }) },
    { name: "accessDays", label: "Брой дни достъп", type: "number", hint: "Напр. 30, 60, 90, 180, 365." },
    { name: "accessEndsAt", label: "Достъп до дата", type: "datetime" },
    { name: "allowRepurchase", label: "Разрешено подновяване след изтичане", type: "bool" },
  ],
  certificate: [
    { name: "certificateEnabled", label: "Издава сертификат", type: "bool" },
    { name: "certMinProgress", label: "Минимален прогрес (%)", type: "number" },
    { name: "certMinScore", label: "Минимален среден резултат от тестовете (%)", type: "number" },
    { name: "certRequireQuizzes", label: "Задължително преминаване на задължителните тестове", type: "bool" },
  ],
  publish: [
    { name: "seoTitle", label: "SEO заглавие", type: "text", max: 70, wide: true },
    { name: "seoDescription", label: "SEO описание", type: "textarea", max: 160, wide: true },
    { name: "canonicalUrl", label: "Canonical адрес (по избор)", type: "url" },
    { name: "publishAt", label: "Планирано публикуване", type: "datetime", hint: "Курсът става видим автоматично в този момент." },
    { name: "noIndex", label: "Без индексиране от търсачки", type: "bool" },
  ],
};

export const LESSON_FIELDS: FieldDef[] = [
  { name: "title", label: "Заглавие", type: "text", required: true, max: 160, wide: true },
  { name: "slug", label: "Адрес (slug)", type: "slug", from: "title", required: true },
  { name: "type", label: "Вид урок", type: "select", required: true, options: opts({ VIDEO: "Видео", TEXT: "Текст", PRESENTATION: "Презентация", EXERCISE: "Упражнение", QUIZ: "Тест" }) },
  { name: "summary", label: "Кратко описание", type: "textarea", max: 400, wide: true },
  { name: "videoProvider", label: "Видео източник", type: "select", required: true, options: opts({ NONE: "Без видео", LOCAL: "Качено видео (защитено)", YOUTUBE: "YouTube", VIMEO: "Vimeo" }) },
  { name: "videoRef", label: "YouTube/Vimeo ID или адрес", type: "text", max: 300, hint: "За качено видео използвайте бутона за качване по-долу." },
  { name: "durationSeconds", label: "Продължителност (секунди)", type: "number" },
  { name: "content", label: "Съдържание на урока", type: "markdown", wide: true },
  { name: "exercise", label: "Практическа задача", type: "markdown", wide: true },
  { name: "isPreview", label: "Безплатен преглед (видим без покупка)", type: "bool" },
  { name: "isHidden", label: "Скрит урок", type: "bool" },
];
