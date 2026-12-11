"use client";

import { useRef, useState, type ComponentProps } from "react";
import { Bold, Eye, Heading2, Italic, Link2, List, ListOrdered, Pencil, Quote } from "lucide-react";
import { previewMarkdownAction } from "@/features/admin/preview-actions";
import { Textarea } from "@/components/ui/field";
import { cn } from "@/lib/cn";

const TOOLS = [
  { icon: Heading2, label: "Заглавие" },
  { icon: Bold, label: "Удебелен" },
  { icon: Italic, label: "Курсив" },
  { icon: List, label: "Списък" },
  { icon: ListOrdered, label: "Номериран списък" },
  { icon: Quote, label: "Цитат" },
  { icon: Link2, label: "Връзка" },
];

/**
 * Лек Markdown редактор с лента с инструменти и преглед.
 * Прегледът се рендерира и почиства на сървъра (sanitize-html), както на сайта.
 */
export function MarkdownEditor(props: ComponentProps<"textarea">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  const [html, setHtml] = useState("");
  const wrap = (before: string, after = before, placeholder = "текст") => {
    const t = ref.current;
    if (!t) return;
    const { selectionStart: s, selectionEnd: e, value } = t;
    const sel = value.slice(s, e) || placeholder;
    t.setRangeText(before + sel + after, s, e, "select");
    t.focus();
    t.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const linePrefix = (prefix: string) => {
    const t = ref.current;
    if (!t) return;
    const { selectionStart: s, selectionEnd: e, value } = t;
    const start = value.lastIndexOf("\n", s - 1) + 1;
    const block = value.slice(start, e).split("\n").map((l, i) => (prefix === "1. " ? `${i + 1}. ` : prefix) + l).join("\n");
    t.setRangeText(block, start, e, "end");
    t.focus();
    t.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const run = (label: string) => {
    switch (label) {
      case "Заглавие": return linePrefix("## ");
      case "Удебелен": return wrap("**");
      case "Курсив": return wrap("_");
      case "Списък": return linePrefix("- ");
      case "Номериран списък": return linePrefix("1. ");
      case "Цитат": return linePrefix("> ");
      case "Връзка": return wrap("[", "](https://)", "текст на връзката");
    }
  };
  return (
    <div className="overflow-hidden rounded-[var(--radius-control)] border border-line-strong focus-within:border-brand">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-line bg-surface px-1.5 py-1">
        {TOOLS.map((t) => (
          <button key={t.label} type="button" onClick={() => run(t.label)} disabled={preview} title={t.label} aria-label={t.label} className="grid h-8 w-8 place-items-center rounded-md text-body hover:bg-white disabled:opacity-40">
            <t.icon className="h-4 w-4" aria-hidden />
          </button>
        ))}
        <span className="flex-1" />
        <button
          type="button"
          onClick={async () => { if (!preview) setHtml(await previewMarkdownAction(ref.current?.value ?? "")); setPreview((p) => !p); }}
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-body hover:bg-white"
          aria-pressed={preview}
        >
          {preview ? <><Pencil className="h-4 w-4" aria-hidden /> Редакция</> : <><Eye className="h-4 w-4" aria-hidden /> Преглед</>}
        </button>
      </div>
      <Textarea ref={ref} {...props} rows={12} className={cn("rounded-none border-0 font-mono text-[14px] focus:ring-0", preview && "hidden")} />
      {/* HTML-ът е почистен на сървъра със същите правила като публичния сайт. */}
      {preview && <div className="prose-bds max-h-[32rem] min-h-[12rem] overflow-y-auto p-4" dangerouslySetInnerHTML={{ __html: html }} />}
    </div>
  );
}
