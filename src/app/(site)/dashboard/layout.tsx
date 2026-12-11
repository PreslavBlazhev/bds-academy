import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/ui/misc";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { requireUser } from "@/lib/auth/current";
import { unreadCount } from "@/services/notifications";

export const metadata: Metadata = { title: { template: "%s · Табло", default: "Табло" }, robots: { index: false } };

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireUser("/dashboard");
  const unread = await unreadCount(user.id);
  return (
    <div className="-mb-24 border-b border-line-strong bg-surface pb-24">
    <Container className="py-8 lg:py-10">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start"><DashboardNav unread={unread} /></aside>
        <div className="min-w-0">{children}</div>
      </div>
    </Container>
    </div>
  );
}
