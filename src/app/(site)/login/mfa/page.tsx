import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { MfaForm } from "@/components/auth/forms";
import { getSessionState } from "@/lib/auth/current";
import { safeReturnTo } from "@/lib/security/redirect";

export const metadata: Metadata = { title: "Двуфакторна проверка", robots: { index: false } };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const state = await getSessionState();
  const returnTo = safeReturnTo((await searchParams).returnTo, "/dashboard");
  if (state.user) redirect(returnTo);
  if (!state.mfaPending) redirect("/login");
  return (
    <AuthShell title="Двуфакторна проверка" description="Въведете кода от приложението за удостоверяване.">
      <MfaForm returnTo={returnTo} />
    </AuthShell>
  );
}
