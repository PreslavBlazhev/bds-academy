// Полета на настройките по групи. Ключовете с точка (social.facebook) са вложени.
export type SettingField = { name: string; label: string; type: "text" | "textarea" | "bool" | "number" | "url"; hint?: string; max?: number };
export type SettingGroup = { key: "site" | "seo" | "footer" | "commerce" | "privacy"; title: string; description?: string; sensitive?: boolean; fields: SettingField[] };

export const SETTING_GROUPS: SettingGroup[] = [
  {
    key: "site", title: "Основна информация", description: "Име, контакти и фирмени данни, които се показват в сайта и имейлите.",
    fields: [
      { name: "name", label: "Име на академията", type: "text", max: 80 },
      { name: "tagline", label: "Кратко мото", type: "text", max: 160 },
      { name: "description", label: "Описание", type: "textarea", max: 400 },
      { name: "contactEmail", label: "Имейл за контакт", type: "text", max: 120 },
      { name: "contactPhone", label: "Телефон", type: "text", max: 40 },
      { name: "address", label: "Адрес", type: "text", max: 200 },
      { name: "workingHours", label: "Работно време", type: "text", max: 120 },
      { name: "companyName", label: "Име на фирмата (юридическо лице)", type: "text", max: 160 },
      { name: "companyId", label: "ЕИК", type: "text", max: 40 },
      { name: "social.facebook", label: "Facebook", type: "url" },
      { name: "social.instagram", label: "Instagram", type: "url" },
      { name: "social.youtube", label: "YouTube", type: "url" },
      { name: "social.linkedin", label: "LinkedIn", type: "url" },
      { name: "social.tiktok", label: "TikTok", type: "url" },
    ],
  },
  {
    key: "seo", title: "SEO", description: "Заглавия и описания по подразбиране за търсачките и социалните мрежи.",
    fields: [
      { name: "titleTemplate", label: "Шаблон на заглавието", type: "text", max: 80, hint: "%s се заменя със заглавието на страницата." },
      { name: "defaultTitle", label: "Заглавие по подразбиране", type: "text", max: 80 },
      { name: "defaultDescription", label: "Описание по подразбиране", type: "textarea", max: 200 },
      { name: "indexDemoContent", label: "Индексиране на демо курсовете (не се препоръчва)", type: "bool" },
    ],
  },
  { key: "footer", title: "Футър", fields: [{ name: "about", label: "Текст за академията", type: "textarea", max: 400 }, { name: "showNewsletter", label: "Форма за бюлетин", type: "bool" }] },
  {
    key: "commerce", title: "Продажби",
    fields: [
      { name: "requireBillingDetails", label: "По подразбиране — фактуриране към фирма", type: "bool" },
      { name: "checkoutNote", label: "Бележка на страницата за плащане", type: "textarea", max: 300 },
      { name: "allowGuestCart", label: "Количка без регистрация", type: "bool" },
    ],
  },
  {
    key: "privacy", title: "Анализи и поверителност", sensitive: true, description: "Скриптовете за анализ се зареждат само след съгласие от посетителя в банера за бисквитки.",
    fields: [
      { name: "analyticsEnabled", label: "Включени анализи (GA4 / GTM / Meta Pixel)", type: "bool" },
      { name: "ga4Id", label: "Google Analytics 4 ID", type: "text", max: 40, hint: "Формат G-XXXXXXX" },
      { name: "gtmId", label: "Google Tag Manager ID", type: "text", max: 40, hint: "Формат GTM-XXXXXX" },
      { name: "metaPixelId", label: "Meta Pixel ID", type: "text", max: 40 },
      { name: "termsVersion", label: "Версия на общите условия", type: "text", max: 20 },
      { name: "privacyVersion", label: "Версия на политиката за поверителност", type: "text", max: 20 },
      { name: "logRetentionDays", label: "Срок за пазене на техническите журнали (дни)", type: "number" },
    ],
  },
];
