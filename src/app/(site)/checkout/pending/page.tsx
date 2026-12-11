import { Clock } from "lucide-react";
import { CheckoutResult } from "@/components/checkout/result";
export const metadata = { title: "Очаква плащане", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  return <CheckoutResult orderId={(await searchParams).order} expect="PROCESSING" icon={Clock} tone="bg-warning-tint text-warning" title="Плащането се обработва" text="Очакваме потвърждение от банката. Достъпът ще бъде предоставен автоматично веднага след потвърждението." />;
}
