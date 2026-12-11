import { Undo2 } from "lucide-react";
import { CheckoutResult } from "@/components/checkout/result";
export const metadata = { title: "Отказана поръчка", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  return <CheckoutResult orderId={(await searchParams).order} expect="CANCELLED" icon={Undo2} tone="bg-surface text-body" title="Поръчката е отказана" text="Плащането беше прекратено. Продуктите остават в количката Ви." />;
}
