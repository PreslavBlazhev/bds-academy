// Шаблони по подразбиране. Могат да се редактират от Админ → Маркетинг → Имейл шаблони.
// Плейсхолдърите {{name}} се екранират при рендериране.
export type TemplateDef = { key: string; name: string; subject: string; body: string; isMarketing?: boolean };

export const DEFAULT_TEMPLATES: TemplateDef[] = [
  {
    key: "welcome",
    name: "Добре дошли",
    subject: "Добре дошли в {{siteName}}",
    body: "Здравейте, {{firstName}}!\n\nПрофилът Ви в {{siteName}} е създаден. Можете да разгледате курсовете и да започнете обучение по всяко време.\n\n[[Към моето табло|{{dashboardUrl}}]]",
  },
  {
    key: "verify_email",
    name: "Потвърждение на имейл",
    subject: "Потвърдете имейла си",
    body: "Здравейте, {{firstName}}!\n\nМоля, потвърдете имейл адреса си, като натиснете бутона по-долу. Връзката е валидна 24 часа.\n\n[[Потвърди имейла|{{link}}]]\n\nАко не сте създавали профил, просто игнорирайте това съобщение.",
  },
  {
    key: "password_reset",
    name: "Забравена парола",
    subject: "Възстановяване на парола",
    body: "Здравейте, {{firstName}}!\n\nПолучихме заявка за смяна на паролата Ви. Връзката е валидна 1 час и може да се използва само веднъж.\n\n[[Задай нова парола|{{link}}]]\n\nАко не сте поискали смяна, игнорирайте това съобщение — паролата Ви остава същата.",
  },
  {
    key: "password_changed",
    name: "Успешна смяна на парола",
    subject: "Паролата Ви беше сменена",
    body: "Здравейте, {{firstName}}!\n\nПаролата за профила Ви беше сменена успешно. Всички други активни сесии бяха прекратени.\n\nАко не сте направили тази промяна, свържете се с нас незабавно.",
  },
  {
    key: "email_change",
    name: "Смяна на имейл",
    subject: "Потвърдете новия си имейл",
    body: "Здравейте, {{firstName}}!\n\nЗа да завършите смяната на имейл адреса, потвърдете новия адрес. Връзката е валидна 24 часа.\n\n[[Потвърди новия имейл|{{link}}]]",
  },
  {
    key: "order_confirmed",
    name: "Потвърдена поръчка",
    subject: "Поръчка {{orderNumber}} е потвърдена",
    body: "Здравейте, {{firstName}}!\n\nБлагодарим Ви! Плащането по поръчка {{orderNumber}} е потвърдено.\n\nСума: {{total}}\nПродукти: {{items}}\n\n[[Към моите поръчки|{{ordersUrl}}]]",
  },
  {
    key: "access_granted",
    name: "Предоставен достъп",
    subject: "Имате достъп до „{{courseTitle}}“",
    body: "Здравейте, {{firstName}}!\n\nВече имате достъп до курса „{{courseTitle}}“. {{accessInfo}}\n\n[[Започни обучението|{{courseUrl}}]]",
  },
  {
    key: "access_expiring",
    name: "Наближаващо изтичане на достъп",
    subject: "Достъпът Ви до „{{courseTitle}}“ изтича скоро",
    body: "Здравейте, {{firstName}}!\n\nДостъпът Ви до курса „{{courseTitle}}“ изтича на {{expiresAt}}. Прогресът Ви ще бъде запазен.\n\n[[Продължи обучението|{{courseUrl}}]]",
  },
  {
    key: "course_completed",
    name: "Завършен курс",
    subject: "Поздравления — завършихте „{{courseTitle}}“",
    body: "Здравейте, {{firstName}}!\n\nПоздравления за завършването на „{{courseTitle}}“. Разгледайте следващите обучения в каталога.\n\n[[Към каталога|{{catalogUrl}}]]",
  },
  {
    key: "certificate_issued",
    name: "Получен сертификат",
    subject: "Сертификатът Ви за „{{courseTitle}}“ е готов",
    body: "Здравейте, {{firstName}}!\n\nИздадохме сертификат за завършването на „{{courseTitle}}“. Код за проверка: {{code}}.\n\n[[Изтегли сертификата|{{certificateUrl}}]]",
  },
  {
    key: "inquiry_reply",
    name: "Отговор на запитване",
    subject: "Отговор на Вашето запитване",
    body: "Здравейте, {{name}}!\n\n{{reply}}\n\nПоздрави,\nЕкипът на {{siteName}}",
  },
  {
    key: "marketing",
    name: "Маркетингово съобщение",
    subject: "{{subject}}",
    body: "{{content}}\n\n—\nПолучавате това съобщение, защото сте се абонирали. [[Отписване|{{unsubscribeUrl}}]]",
    isMarketing: true,
  },
];

export function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function fill(text: string, vars: Record<string, string>) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? "");
}

/** Рендерира текст + бутони [[Етикет|URL]] в семпъл бяло-син HTML layout. */
export function renderEmailHtml(subject: string, body: string, vars: Record<string, string>, siteName: string) {
  const escapedVars = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, escapeHtml(v)]));
  const filled = fill(escapeHtml(body), escapedVars);
  const html = filled
    .split(/\n{2,}/)
    .map((para) => {
      const btn = para.match(/^\[\[(.+?)\|(.+?)\]\]$/);
      if (btn) {
        return `<p style="margin:24px 0"><a href="${btn[2]}" style="background:#2563EB;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;display:inline-block">${btn[1]}</a></p>`;
      }
      const inline = para.replace(/\[\[(.+?)\|(.+?)\]\]/g, '<a href="$2" style="color:#1D4ED8">$1</a>');
      return `<p style="margin:0 0 16px;line-height:1.6">${inline.replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
  return `<!doctype html><html lang="bg"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;background:#F7FAFF;font-family:Inter,Segoe UI,Arial,sans-serif;color:#334155">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7FAFF;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #E2E8F0;border-radius:12px">
<tr><td style="padding:24px 32px;border-bottom:1px solid #E2E8F0"><span style="display:inline-block;width:28px;height:28px;border-radius:7px;background:#2563EB;color:#fff;font-weight:700;text-align:center;line-height:28px;font-size:13px">B</span>
<span style="font-weight:700;color:#0F172A;font-size:16px;margin-left:8px;vertical-align:middle">${escapeHtml(siteName)}</span></td></tr>
<tr><td style="padding:28px 32px;font-size:15px">${html}</td></tr>
<tr><td style="padding:16px 32px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B">Това съобщение е изпратено от ${escapeHtml(siteName)}.</td></tr>
</table></td></tr></table></body></html>`;
}

export function renderEmailText(body: string, vars: Record<string, string>) {
  return fill(body, vars).replace(/\[\[(.+?)\|(.+?)\]\]/g, "$1: $2");
}
