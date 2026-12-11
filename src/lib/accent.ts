// Постоянен цветови акцент за всяко направление. Ползва се еднакво на началната страница,
// в каталога и в страницата на курса. Неизвестните (бъдещи) направления получават синьо.
export type Accent = "blue" | "teal" | "violet";

const BY_SLUG: Record<string, Accent> = {
  marketing: "blue",
  prodazhbi: "teal",
  "izkustven-intelekt": "violet",
};

const BY_ICON: Record<string, Accent> = {
  Megaphone: "blue",
  Handshake: "teal",
  Briefcase: "teal",
  TrendingUp: "teal",
  Sparkles: "violet",
  Lightbulb: "violet",
};

export function categoryAccent(cat: { slug?: string | null; icon?: string | null } | null | undefined): Accent {
  if (!cat) return "blue";
  return (cat.slug && BY_SLUG[cat.slug]) || (cat.icon && BY_ICON[cat.icon]) || "blue";
}

/** CSS клас, който задава --accent и --accent-tint (виж globals.css). */
export function accentClass(cat: Parameters<typeof categoryAccent>[0]) {
  return `accent-${categoryAccent(cat)}`;
}
