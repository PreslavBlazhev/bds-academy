import { ChevronDown } from "lucide-react";

/** Достъпен accordion чрез нативни <details>/<summary>. */
export function FaqList({ items }: { items: { id?: string; question: string; answer: string }[] }) {
  return (
    <div className="divide-y divide-line-strong overflow-hidden rounded-[var(--radius-card)] border border-line-strong bg-white shadow-[var(--shadow-soft)]">
      {items.map((f, i) => (
        <details key={f.id ?? i} className="group border-l-4 border-transparent px-5 transition-colors open:border-brand open:bg-tint [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-[17px] font-bold text-ink hover:text-brand-hover">
            <span>{f.question}</span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line-strong bg-white text-brand transition-transform duration-200 group-open:rotate-180">
              <ChevronDown className="h-4 w-4" aria-hidden />
            </span>
          </summary>
          <p className="-mt-1 pb-5 text-[15px] leading-relaxed text-body">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
