import Link from "next/link";
import { forwardRef, type ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "link" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 active:translate-y-px select-none";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white shadow-[0_1px_2px_rgb(22_52_87/0.2),0_6px_14px_-6px_rgb(36_90_200/0.65)] hover:bg-brand-hover",
  secondary: "bg-tint text-brand-deep hover:bg-tint-strong",
  outline: "border border-line-strong bg-white text-navy hover:border-brand hover:bg-tint hover:text-brand-hover",
  ghost: "text-body hover:bg-surface hover:text-ink",
  danger: "bg-danger text-white hover:bg-red-800",
  link: "text-brand-hover underline-offset-4 hover:underline px-0 h-auto",
};

const sizes: Record<Size, string> = {
  sm: "h-9 rounded-[9px] px-3 text-sm",
  md: "h-11 rounded-[var(--radius-control)] px-5 text-[15px]",
  lg: "h-12 rounded-[var(--radius-control)] px-6 text-base",
  icon: "h-10 w-10 rounded-[var(--radius-control)]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], variant === "link" ? "" : sizes[size], className);
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size; loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className, loading, children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />}
      {children}
    </button>
  );
});

type LinkButtonProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

export function LinkButton({ variant = "primary", size = "md", className, ...props }: LinkButtonProps) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
