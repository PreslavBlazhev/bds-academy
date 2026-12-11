import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { Alert } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { confirmEmailChange, verifyEmailToken } from "@/services/auth";

export const metadata: Metadata = { title: "Потвърждение на имейл", robots: { index: false }, referrer: "no-referrer" };

// Потвърждението става с изрично натискане (POST), за да не се консумира токенът от скенери на връзки.
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string; type?: string; done?: string; failed?: string }> }) {
  const sp = await searchParams;
  async function confirm(fd: FormData) {
    "use server";
    const { redirect } = await import("next/navigation");
    const token = String(fd.get("token") ?? "");
    const type = String(fd.get("type") ?? "");
    const ok = type === "change" ? (await confirmEmailChange(token)).ok : await verifyEmailToken(token);
    redirect(ok ? `/verify-email?done=1${type === "change" ? "&type=change" : ""}` : "/verify-email?failed=1");
  }
  return (
    <AuthShell title="Потвърждение на имейл">
      {sp.done ? (
        <div className="space-y-5">
          <Alert tone="success" title="Имейлът е потвърден">{sp.type === "change" ? "Новият имейл е активен. Влезте отново." : "Благодарим! Профилът Ви е потвърден."}</Alert>
          <LinkButton href={sp.type === "change" ? "/login" : "/dashboard"}>{sp.type === "change" ? "Вход" : "Към таблото"}</LinkButton>
        </div>
      ) : sp.failed || !sp.token ? (
        <Alert tone="error" title="Връзката е невалидна или е изтекла">Можете да поискате нова връзка от страницата „Профил“.</Alert>
      ) : (
        <form action={confirm} className="space-y-5">
          <input type="hidden" name="token" value={sp.token} />
          <input type="hidden" name="type" value={sp.type === "change" ? "change" : "verify"} />
          <p className="text-body">Натиснете бутона, за да потвърдите имейл адреса си.</p>
          <button type="submit" className="inline-flex h-12 items-center rounded-[var(--radius-control)] bg-brand px-6 font-semibold text-white hover:bg-brand-hover">Потвърди имейла</button>
        </form>
      )}
    </AuthShell>
  );
}
