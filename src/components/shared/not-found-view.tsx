import Link from "next/link";
import { LinkButton } from "@/components/ui/button";

export function NotFoundView({ standalone = false }: { standalone?: boolean }) {
  return (
    <div className={`mx-auto flex max-w-xl flex-col items-start px-5 ${standalone ? "min-h-screen justify-center" : "py-24"}`}>
      {standalone && <Link href="/" className="mb-10 font-bold text-ink">BDS Academy</Link>}
      <p className="font-mono text-sm font-semibold text-brand">404</p>
      <h1 className="mt-2 text-3xl font-bold">Страницата не е намерена</h1>
      <p className="mt-3 text-[17px] text-body">Възможно е адресът да е сгрешен или страницата да е преместена или премахната.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <LinkButton href="/">Към началото</LinkButton>
        <LinkButton href="/courses" variant="outline">Всички курсове</LinkButton>
        <LinkButton href="/search" variant="ghost">Търсене</LinkButton>
      </div>
    </div>
  );
}
