import { CheckCircle2 } from "lucide-react";
import { CheckoutResult } from "@/components/checkout/result";
export const metadata = { title: "Успешна поръчка", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  return <CheckoutResult orderId={(await searchParams).order} expect="PAID" icon={CheckCircle2} tone="bg-success-tint text-success" title="Плащането е потвърдено" text="Благодарим Ви! Достъпът до обучението е активен. Изпратихме Ви потвърждение по имейл." />;
}
