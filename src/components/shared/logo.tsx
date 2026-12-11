import { cn } from "@/lib/cn";

/** Оригинален знак BDS Academy: геометрично „B“ в син квадрат + точка-акцент. */
export function LogoMark({ className, title, onDark }: { className?: string; title?: string; onDark?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-8 w-8 shrink-0", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <rect width="32" height="32" rx="8" fill={onDark ? "#2F6BE0" : "#245AC8"} />
      {onDark && <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" />}
      <path d="M10.5 8.5v15" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M10.5 8.5h6.25a3.75 3.75 0 0 1 0 7.5H10.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M10.5 16h7.25a3.75 3.75 0 0 1 0 7.5H10.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
      <circle cx="24.25" cy="8.75" r="1.75" fill={onDark ? "#9CC2FF" : "#BFDBFE"} />
    </svg>
  );
}

/** tone="light" — светъл вариант за тъмносиния header и footer. */
export function Logo({ name = "BDS Academy", logoUrl, compact, className, tone = "dark" }: { name?: string; logoUrl?: string | null; compact?: boolean; className?: string; tone?: "dark" | "light" }) {
  const light = tone === "light";
  if (logoUrl) {
    // Качено лого стои върху бяла подложка в тъмния header, за да остане четливо при всякакви цветове.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt={name} className={cn("h-8 w-auto", light && "rounded-md bg-white px-1.5 py-1 h-9", className)} />;
  }
  const [first, ...rest] = name.split(" ");
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark onDark={light} />
      {!compact && (
        <span className={cn("font-display text-[1.0625rem] font-extrabold tracking-[-0.02em]", light ? "text-white" : "text-ink")}>
          {first}
          {rest.length > 0 && <span className={cn("ml-1 font-semibold", light ? "text-[#9cc2ff]" : "text-brand")}>{rest.join(" ")}</span>}
        </span>
      )}
    </span>
  );
}
