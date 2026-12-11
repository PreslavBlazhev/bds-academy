import type { ReactNode } from "react";
import { Container } from "@/components/ui/misc";

export function AuthShell({ title, description, children, aside }: { title: string; description?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="bg-grad-light -mb-24 border-b border-line-strong pb-24">
    <Container className="py-8 sm:py-14">
      <div className="mx-auto grid max-w-5xl items-start gap-10 lg:grid-cols-[1fr_0.9fr]">
        <div className="mx-auto w-full max-w-md rounded-[var(--radius-card)] border border-line-strong border-t-4 border-t-brand bg-white p-5 shadow-[var(--shadow-lift)] sm:p-8 lg:mx-0">
          <h1 className="text-[1.75rem] font-extrabold tracking-[-0.025em] text-navy sm:text-3xl">{title}</h1>
          {description && <div className="mt-2 text-body">{description}</div>}
          <div className="mt-7">{children}</div>
        </div>
        {aside && <div className="hidden lg:block">{aside}</div>}
      </div>
    </Container>
    </div>
  );
}
