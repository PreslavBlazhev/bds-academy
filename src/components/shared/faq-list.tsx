import { ChevronDown } from "lucide-react";

/** Достъпен accordion чрез нативни <details>/<summary>. */
export function FaqList({ items }: { items: { id?: string; question: string; answer: string }[] }) {
  return (
    <div className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white">
      {items.map((f, i) => (
        <details key={f.id ?? i} className="group px-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-semibold text-ink">
            <span>{f.question}</span>
            <ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
          </summary>
          <p className="-mt-1 pb-5 text-[15px] leading-relaxed text-body">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
