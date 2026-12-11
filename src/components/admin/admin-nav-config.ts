import type { Permission } from "@/lib/permissions";

export type AdminNavItem = { href: string; label: string; permission: Permission | Permission[] };
export type AdminNavGroup = { title: string; items: AdminNavItem[] };

export const ADMIN_NAV: AdminNavGroup[] = [
  { title: "Общ преглед", items: [{ href: "/admin", label: "Табло и статистика", permission: "admin.access" }] },
  {
    title: "Обучения",
    items: [
      { href: "/admin/courses", label: "Курсове", permission: ["courses.manage_all", "courses.manage_assigned"] },
      { href: "/admin/r/programs", label: "Програми", permission: "courses.manage_all" },
      { href: "/admin/r/modules", label: "Модули", permission: "courses.manage_all" },
      { href: "/admin/r/categories", label: "Категории", permission: "categories.manage" },
      { href: "/admin/r/instructors", label: "Преподаватели", permission: "courses.manage_all" },
      { href: "/admin/r/events", label: "Събития и семинари", permission: "events.manage" },
      { href: "/admin/submissions", label: "Тестове за проверка", permission: "submissions.review" },
      { href: "/admin/certificates", label: "Сертификати", permission: "certificates.manage" },
    ],
  },
  {
    title: "Потребители",
    items: [
      { href: "/admin/users", label: "Потребители", permission: "users.view" },
      { href: "/admin/access", label: "Достъпи до курсове", permission: "access.manage" },
    ],
  },
  {
    title: "Продажби",
    items: [
      { href: "/admin/orders", label: "Поръчки и плащания", permission: "orders.view" },
      { href: "/admin/r/coupons", label: "Промокодове", permission: "coupons.manage" },
      { href: "/admin/r/bundles", label: "Пакети", permission: "bundles.manage" },
    ],
  },
  {
    title: "Маркетинг",
    items: [
      { href: "/admin/funnels", label: "Фунии и оферти", permission: "marketing.manage" },
      { href: "/admin/campaigns", label: "Кампании и UTM", permission: "marketing.manage" },
      { href: "/admin/r/banners", label: "Банери", permission: "marketing.manage" },
      { href: "/admin/newsletter", label: "Абонати", permission: "marketing.manage" },
    ],
  },
  {
    title: "Съдържание",
    items: [
      { href: "/admin/home", label: "Начална страница", permission: "content.manage" },
      { href: "/admin/r/pages", label: "Страници", permission: "content.manage" },
      { href: "/admin/r/posts", label: "Блог и новини", permission: "content.manage" },
      { href: "/admin/r/faqs", label: "Въпроси и отговори", permission: "content.manage" },
      { href: "/admin/r/resources", label: "Ресурси", permission: "content.manage" },
      { href: "/admin/r/partners", label: "Партньори", permission: "content.manage" },
      { href: "/admin/r/jobs", label: "Свободни позиции", permission: "content.manage" },
      { href: "/admin/media", label: "Медийна библиотека", permission: "media.manage" },
    ],
  },
  {
    title: "Комуникация",
    items: [
      { href: "/admin/messages", label: "Запитвания", permission: "messages.manage" },
      { href: "/admin/emails", label: "Изпратени имейли", permission: "settings.operational" },
      { href: "/admin/r/email-templates", label: "Имейл шаблони", permission: "settings.operational" },
    ],
  },
  {
    title: "Система",
    items: [
      { href: "/admin/settings", label: "Настройки", permission: "settings.operational" },
      { href: "/admin/integrations", label: "Плащания и интеграции", permission: "settings.operational" },
      { href: "/admin/audit", label: "Одит журнал", permission: "audit.view" },
      { href: "/admin/security", label: "Сигурност", permission: "security.view" },
      { href: "/admin/system", label: "Архиви и система", permission: "backups.manage" },
    ],
  },
];
