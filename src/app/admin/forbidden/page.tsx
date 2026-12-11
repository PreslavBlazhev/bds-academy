import { ShieldAlert } from "lucide-react";
import { LinkButton } from "@/components/ui/button";

export const metadata = { title: "Нямате достъп" };

export default function Forbidden() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <ShieldAlert className="mx-auto h-10 w-10 text-warning" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold">Нямате права за тази секция</h1>
      <p className="mt-2 text-muted">Ако смятате, че е грешка, свържете се със собственика на академията.</p>
      <LinkButton href="/admin" className="mt-6">Към таблото</LinkButton>
    </div>
  );
}
