import type { ComponentProps, ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export function Container({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-[1240px] px-5 sm:px-6 lg:px-8", className)} {...props} />;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-[var(--radius-card)] border border-line-strong/70 bg-white shadow-[var(--shadow-card)]", className)} {...props} />;
}

type Tone = "neutral" | "brand" | "success" | "danger" | "warning" | "demo";
const tones: Record<Tone, string> = {
  neutral: "bg-surface text-body border-line",
  brand: "bg-tint text-brand-deep border-tint-strong",
  success: "bg-success-tint text-success border-green-200",
  danger: "bg-danger-tint text-danger border-red-200",
  warning: "bg-warning-tint text-warning border-amber-200",
  demo: "bg-amber-50 text-amber-800 border-amber-300",
};

export function Badge({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap", tones[tone], className)}
      {...props}
    />
  );
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge tone="demo" className={className} title="Демонстрационно съдържание">
      DEMO
    </Badge>
  );
}

const alertIcons: Record<"info" | "success" | "error" | "warning", LucideIcon> = {
  info: Info,
  success: CheckCircle2,
  error: AlertCircle,
  warning: TriangleAlert,
};
const alertTones = {
  info: "border-tint-strong bg-tint text-brand-deep",
  success: "border-green-200 bg-success-tint text-success",
  error: "border-red-200 bg-danger-tint text-danger",
  warning: "border-amber-200 bg-warning-tint text-warning",
};

export function Alert({ tone = "info", title, children, className }: { tone?: keyof typeof alertTones; title?: ReactNode; children?: ReactNode; className?: string }) {
  const Icon = alertIcons[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-sm", alertTones[tone], className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5", "text-[0.9rem]")}>{children}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action, className }: { icon?: LucideIcon; title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface px-6 py-14 text-center", className)}>
      {Icon && (
        <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-white text-brand shadow-[var(--shadow-soft)]">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      )}
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      {children && <div className="mt-1.5 max-w-md text-[15px] text-muted">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ProgressBar({ value, className, label }: { value: number; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Прогрес"}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-tint-strong", className)}
    >
      <div className="h-full rounded-full bg-brand transition-[width] duration-500 ease-out" style={{ width: `${v}%` }} />
    </div>
  );
}

export function PageHeader({ title, description, actions, children, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("bg-grad-light border-b border-line-strong", className)}>
      <Container className="py-10 sm:py-12">
        {children}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-3xl font-extrabold text-navy sm:text-[2.5rem]">{title}</h1>
            {description && <p className="mt-3 text-lg text-body">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 gap-3">{actions}</div>}
        </div>
      </Container>
    </div>
  );
}

/** Заглавие на раздел. Синята черта отгоре маркира началото на нов раздел при скрол. */
export function SectionHeading({ title, description, action, className, as: Tag = "h2", eyebrow, onDark }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string; as?: "h2" | "h3"; eyebrow?: ReactNode; onDark?: boolean }) {
  return (
    <div className={cn("mb-9 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="max-w-2xl">
        <span aria-hidden className={cn("mb-4 block h-1 w-10 rounded-full", onDark ? "bg-[#7fb0ff]" : "bg-brand")} />
        {eyebrow && <p className={cn("mb-1.5 text-xs font-bold uppercase tracking-[0.1em]", onDark ? "text-[#9cc2ff]" : "text-brand")}>{eyebrow}</p>}
        <Tag className={cn("text-[1.625rem] font-extrabold sm:text-[2rem]", onDark ? "text-white" : "text-navy")}>{title}</Tag>
        {description && <p className={cn("mt-2 text-[17px]", onDark ? "text-blue-100" : "text-body")}>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line-strong/70 bg-white p-5 shadow-[var(--shadow-soft)]">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="tabular mt-1 font-display text-2xl font-bold text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
