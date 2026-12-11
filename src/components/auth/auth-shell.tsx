import type { ReactNode } from "react";
import { Container } from "@/components/ui/misc";

export function AuthShell({ title, description, children, aside }: { title: string; description?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <Container className="py-12 sm:py-16">
      <div className="mx-auto grid max-w-5xl items-start gap-10 lg:grid-cols-[1fr_0.9fr]">
        <div className="mx-auto w-full max-w-md lg:mx-0">
          <h1 className="text-3xl font-extrabold tracking-[-0.025em]">{title}</h1>
          {description && <div className="mt-2 text-muted">{description}</div>}
          <div className="mt-8">{children}</div>
        </div>
        {aside && <div className="hidden lg:block">{aside}</div>}
      </div>
    </Container>
  );
}
