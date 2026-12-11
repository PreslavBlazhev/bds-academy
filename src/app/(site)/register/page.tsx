import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthAside } from "@/components/auth/auth-aside";
import { RegisterForm } from "@/components/auth/forms";
import { getCurrentUser } from "@/lib/auth/current";
import { safeReturnTo } from "@/lib/security/redirect";

export const metadata: Metadata = { title: "Регистрация", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const sp = await searchParams;
  const returnTo = safeReturnTo(sp.returnTo, "/dashboard");
  if (await getCurrentUser()) redirect(returnTo);
  return (
    <AuthShell title="Създайте профил" description="Регистрацията е безплатна и отнема около минута." aside={<AuthAside returnTo={returnTo} />}>
      <RegisterForm returnTo={returnTo} />
    </AuthShell>
  );
}
