"use server";

import { assertPermission } from "@/lib/auth/current";
import { renderMarkdown } from "@/lib/security/sanitize";

/** Преглед на Markdown в редактора — рендерира се и се почиства на сървъра (като на сайта). */
export async function previewMarkdownAction(md: string) {
  await assertPermission("admin.access");
  return renderMarkdown(String(md ?? "").slice(0, 60_000));
}
