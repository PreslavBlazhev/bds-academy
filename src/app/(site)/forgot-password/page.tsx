import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Забравена парола", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell title="Забравена парола" description="Въведете имейла си и ще Ви изпратим връзка за смяна на паролата.">
      <ForgotForm />
    </AuthShell>
  );
}
