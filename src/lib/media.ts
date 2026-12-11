/** URL за изображение: статичен път (/images/...) или ключ от публичното storage. */
export function mediaUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (key.startsWith("/")) return key;
  if (key.startsWith("public/")) return `/files/${key}`;
  return null; // частните файлове никога не получават публичен URL
}
