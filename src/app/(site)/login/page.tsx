import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthAside } from "@/components/auth/auth-aside";
import { LoginForm } from "@/components/auth/forms";
import { getCurrentUser } from "@/lib/auth/current";
import { safeReturnTo } from "@/lib/security/redirect";

export const metadata: Metadata = { title: "Вход", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ returnTo?: string; reset?: string; verified?: string }> }) {
  const sp = await searchParams;
  const returnTo = safeReturnTo(sp.returnTo, "/dashboard");
  if (await getCurrentUser()) redirect(returnTo);
  const notice = sp.reset ? "Паролата е сменена. Влезте с новата си парола." : sp.verified ? "Имейлът е потвърден." : undefined;
  return (
    <AuthShell title="Вход в профила" description="Влезте, за да продължите обучението си." aside={<AuthAside returnTo={returnTo} />}>
      <LoginForm returnTo={returnTo} notice={notice} />
    </AuthShell>
  );
}
