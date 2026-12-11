"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current";
import { createOrderFromCart, CheckoutError, processPaymentEvent, termsVersion } from "@/services/orders";
import { readAttribution } from "@/lib/attribution";
import { db } from "@/lib/db";
import { mockProvider, signMockEvent } from "@/lib/payments/providers";
import type { ProviderEvent } from "@/lib/payments/types";
import { randomUUID } from "node:crypto";

export type CheckoutState = { error?: string; fieldErrors?: Record<string, string> };

const billingSchema = z.object({
  billingType: z.enum(["person", "company"]).default("person"),
  companyName: z.string().trim().max(160).optional(),
  companyId: z.string().trim().max(20).regex(/^[0-9A-Za-z]*$/, "ЕИК може да съдържа само цифри и букви.").optional(),
  vatNumber: z.string().trim().max(20).optional(),
  address: z.string().trim().max(200).optional(),
  city: z.string().trim().max(80).optional(),
});

export async function checkoutAction(_prev: CheckoutState, fd: FormData): Promise<CheckoutState> {
  const user = await requireUser("/checkout");
  if (fd.get("acceptTerms") !== "on") return { fieldErrors: { acceptTerms: "Необходимо е да приемете общите условия." } };
  const billing = billingSchema.safeParse(Object.fromEntries(fd));
  if (!billing.success) return { error: billing.error.issues[0].message };
  if (billing.data.billingType === "company" && !billing.data.companyName) return { fieldErrors: { companyName: "Въведете име на фирмата." } };
  const attr = await readAttribution();
  let target: string;
  try {
    const res = await createOrderFromCart({
      user,
      idempotencyKey: String(fd.get("idempotencyKey") ?? ""),
      provider: String(fd.get("provider") ?? "mock"),
      billing: billing.data.billingType === "company" ? (billing.data as Record<string, string>) : null,
      termsVersion: await termsVersion(),
      utm: attr?.utm ?? null,
      landingPageId: attr?.lp ?? null,
    });
    target = res.redirectUrl;
  } catch (e) {
    if (e instanceof CheckoutError) return { error: e.message };
    console.error("checkout", e instanceof Error ? e.message : e);
    return { error: "Възникна грешка при създаването на поръчката. Опитайте отново." };
  }
  redirect(target);
}

const outcomes = ["SUCCEEDED", "FAILED", "CANCELLED", "PENDING"] as const;

/**
 * Симулатор на доставчик (само в development/test). Резултатът минава през същия път като истински webhook:
 * подписано събитие → проверка на подписа → processPaymentEvent (idempotency, сума, валута).
 */
export async function mockPayAction(fd: FormData) {
  if (!mockProvider.isAvailable()) redirect("/checkout/failed");
  const user = await requireUser("/checkout");
  const paymentId = z.string().min(5).max(40).parse(fd.get("paymentId"));
  const outcome = z.enum(outcomes).parse(fd.get("outcome"));
  const payment = await db.payment.findUnique({ where: { id: paymentId }, include: { order: true } });
  if (!payment || payment.order.userId !== user.id || payment.provider !== "mock") redirect("/dashboard/orders");
  const event: ProviderEvent = {
    provider: "mock",
    providerEventId: `evt_${randomUUID()}`,
    paymentId: payment.id,
    providerTransactionId: payment.providerTransactionId ?? "",
    outcome,
    amountCents: payment.amountCents,
    currency: payment.currency,
    failureReason: outcome === "FAILED" ? "Тестово: картата е отказана от банката" : outcome === "CANCELLED" ? "Тестово: плащането е отказано от клиента" : undefined,
  };
  // Подписваме и валидираме точно както при webhook
  const { body, signature } = signMockEvent(event);
  const verified = await mockProvider.parseWebhook(body, new Headers({ "x-mock-signature": signature }));
  try {
    await processPaymentEvent(verified);
  } catch (e) {
    console.error("mock payment", e instanceof Error ? e.message : e);
  }
  const map = { SUCCEEDED: "success", FAILED: "failed", CANCELLED: "cancelled", PENDING: "pending" } as const;
  redirect(`/checkout/${map[outcome]}?order=${payment.orderId}`);
}
