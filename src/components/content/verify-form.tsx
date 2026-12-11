import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

export function VerifyForm({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <form action="/certificates/verify" method="get" className="flex flex-col gap-3 sm:flex-row" role="search" aria-label="Проверка на сертификат">
      <label htmlFor="code" className="sr-only">Код на сертификата</label>
      <Input id="code" name="code" defaultValue={defaultValue} placeholder="BDS-XXXX-XXXX" autoCapitalize="characters" spellCheck={false} maxLength={20} className="font-mono sm:max-w-xs" required />
      <Button type="submit">Провери</Button>
    </form>
  );
}
