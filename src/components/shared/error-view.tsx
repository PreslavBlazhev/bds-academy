"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = typeof error === "object" && error && "digest" in error ? String((error as { digest?: string }).digest ?? "") : "";
  return (
    <div className="mx-auto max-w-xl px-5 py-24" role="alert">
      <h1 className="text-3xl font-bold">Нещо се обърка</h1>
      <p className="mt-3 text-[17px] text-body">Възникна неочаквана грешка. Данните Ви са запазени — опитайте отново или се върнете към началото.</p>
      {digest && <p className="mt-3 font-mono text-xs text-muted">Код на грешката: {digest}</p>}
      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={() => retry()}>Опитай отново</Button>
        <Link href="/" className="inline-flex h-11 items-center px-4 font-semibold text-brand-hover hover:underline">Към началото</Link>
      </div>
    </div>
  );
}
