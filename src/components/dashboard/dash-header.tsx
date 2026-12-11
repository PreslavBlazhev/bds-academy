import type { ReactNode } from "react";

export function DashHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-navy sm:text-[2rem]">{title}</h1>
        {description && <p className="mt-1 text-body">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
