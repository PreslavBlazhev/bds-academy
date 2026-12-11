export type NavLink = { href: string; label: string; description?: string; key: string };
export type NavGroup = { key: string; label: string; href: string; children?: NavLink[] };

export const MAIN_NAV: NavGroup[] = [
  { key: "programs", label: "Програми", href: "/programs" },
  {
    key: "courses",
    label: "Курсове",
    href: "/courses",
    children: [
      { key: "courses-all", href: "/courses", label: "Всички курсове", description: "Пълният каталог с филтри и търсене" },
      { key: "free-courses", href: "/free-courses", label: "Безплатни курсове", description: "Започни без плащане" },
      { key: "upcoming", href: "/upcoming", label: "Предстоящи курсове", description: "Обучения с начална дата" },
      { key: "categories", href: "/categories", label: "Направления", description: "Курсове по тематики" },
      { key: "modules", href: "/modules", label: "Учебни модули", description: "Тематични блокове от курсове" },
    ],
  },
  { key: "seminars", label: "Семинари", href: "/seminars" },
  { key: "resources", label: "Ресурси", href: "/resources" },
  {
    key: "about",
    label: "За нас",
    href: "/about",
    children: [
      { key: "about-academy", href: "/about", label: "За академията", description: "Кои сме и как обучаваме" },
      { key: "instructors", href: "/instructors", label: "Преподаватели", description: "Хората зад курсовете" },
      { key: "certificates", href: "/certificates", label: "Сертификати", description: "Как се издават и проверяват" },
      { key: "partners", href: "/partners", label: "Партньори", description: "Организации, с които работим" },
      { key: "blog", href: "/blog", label: "Блог", description: "Статии и практически съвети" },
      { key: "contact", href: "/contact", label: "Контакти", description: "Свържи се с екипа" },
    ],
  },
];

export const FOOTER_NAV = {
  learn: [
    { href: "/courses", label: "Всички курсове" },
    { href: "/programs", label: "Учебни програми" },
    { href: "/free-courses", label: "Безплатни курсове" },
    { href: "/categories", label: "Направления" },
    { href: "/calendar", label: "Календар" },
    { href: "/seminars", label: "Семинари" },
    { href: "/workshops", label: "Практически обучения" },
  ],
  academy: [
    { href: "/about", label: "За академията" },
    { href: "/how-it-works", label: "Как работи" },
    { href: "/instructors", label: "Преподаватели" },
    { href: "/certificates/verify", label: "Проверка на сертификат" },
    { href: "/business", label: "Обучения за бизнеса" },
    { href: "/become-instructor", label: "Стани преподавател" },
    { href: "/careers", label: "Работа при нас" },
  ],
  help: [
    { href: "/faq", label: "Често задавани въпроси" },
    { href: "/pricing", label: "Цени и такси" },
    { href: "/blog", label: "Блог" },
    { href: "/news", label: "Новини" },
    { href: "/community", label: "Общност" },
    { href: "/contact", label: "Контакти" },
  ],
  legal: [
    { href: "/terms", label: "Общи условия" },
    { href: "/privacy", label: "Поверителност" },
    { href: "/cookies", label: "Бисквитки" },
    { href: "/refund-policy", label: "Възстановяване на суми" },
    { href: "/accessibility", label: "Достъпност" },
  ],
};
