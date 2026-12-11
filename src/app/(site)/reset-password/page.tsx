import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/forms";
import { Alert } from "@/components/ui/misc";
import { peekAuthToken } from "@/services/auth";

export const metadata: Metadata = { title: "Нова парола", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const valid = token ? await peekAuthToken(token, "PASSWORD_RESET") : null;
  return (
    <AuthShell title="Задайте нова парола">
      {valid ? (
        <ResetForm token={token} />
      ) : (
        <Alert tone="error" title="Връзката е невалидна или е изтекла">
          Връзките за смяна на паролата са валидни 1 час и могат да се използват само веднъж. <Link href="/forgot-password" className="font-semibold underline">Поискайте нова връзка</Link>.
        </Alert>
      )}
    </AuthShell>
  );
}
