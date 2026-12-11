import { XCircle } from "lucide-react";
import { CheckoutResult } from "@/components/checkout/result";
export const metadata = { title: "Неуспешна поръчка", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  return <CheckoutResult orderId={(await searchParams).order} expect="FAILED" icon={XCircle} tone="bg-danger-tint text-danger" title="Плащането е неуспешно" text="Не беше таксувана сума и не е предоставен достъп. Можете да опитате отново." />;
}
