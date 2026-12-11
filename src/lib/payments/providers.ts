import "server-only";
import { randomUUID } from "node:crypto";
import { env } from "@/lib/env";
import { hmac, safeEqual } from "@/lib/security/crypto";
import type { PaymentProvider, ProviderEvent } from "@/lib/payments/types";

/**
 * Локален симулатор. Недостъпен в production. Пренасочва към /checkout/mock/[paymentId],
 * където в development може да се избере резултат. Резултатът се изпраща като подписано
 * сървърно събитие (HMAC с APP_SECRET), точно както би пристигнал истински webhook.
 */
export const mockProvider: PaymentProvider = {
  id: "mock",
  label: "Тестово плащане (симулатор)",
  isAvailable: () => process.env.NODE_ENV !== "production",
  statusText: () => (process.env.NODE_ENV !== "production" ? "Активен (само за разработка)" : "Изключен в production"),
  async createPayment(input) {
    if (process.env.NODE_ENV === "production") throw new Error("Тестовият доставчик е недостъпен в production.");
    return { redirectUrl: `/checkout/mock/${input.paymentId}`, providerTransactionId: `mock_${randomUUID()}` };
  },
  async refund() {
    if (process.env.NODE_ENV === "production") throw new Error("Тестовият доставчик е недостъпен в production.");
    return { providerRefundId: `mock_re_${randomUUID()}` };
  },
  async parseWebhook(rawBody, headers) {
    if (process.env.NODE_ENV === "production") throw new Error("Недостъпно.");
    const signature = headers.get("x-mock-signature") ?? "";
    if (!safeEqual(signature, hmac(rawBody))) throw new Error("Невалиден подпис.");
    return JSON.parse(rawBody) as ProviderEvent;
  },
};

export function signMockEvent(event: ProviderEvent) {
  const body = JSON.stringify(event);
  return { body, signature: hmac(body) };
}

/** Подготвен интерфейс за Stripe. Не е активиран — нужни са STRIPE_SECRET_KEY и STRIPE_WEBHOOK_SECRET. */
export const stripeProvider: PaymentProvider = {
  id: "stripe",
  label: "Карта (Stripe)",
  isAvailable: () => false,
  statusText: () => (env().STRIPE_SECRET_KEY ? "Ключовете са зададени, но интеграцията не е активирана в кода" : "Не е конфигурирано"),
  async createPayment() {
    throw new Error("Stripe не е конфигуриран. Виж docs/PAYMENTS.md.");
  },
  async refund() {
    throw new Error("Stripe не е конфигуриран.");
  },
  async parseWebhook() {
    // При активиране: stripe.webhooks.constructEvent(rawBody, headers.get('stripe-signature'), STRIPE_WEBHOOK_SECRET)
    throw new Error("Stripe не е конфигуриран.");
  },
};

/** Подготвен интерфейс за банков виртуален POS (напр. по протокол на българска банка). */
export const bankVposProvider: PaymentProvider = {
  id: "bank_vpos",
  label: "Карта (банков виртуален POS)",
  isAvailable: () => false,
  statusText: () => (env().BANK_VPOS_MERCHANT_ID ? "Данните са зададени, но интеграцията не е активирана" : "Не е конфигурирано"),
  async createPayment() {
    throw new Error("Банковият виртуален POS не е конфигуриран. Виж docs/PAYMENTS.md.");
  },
  async refund() {
    throw new Error("Банковият виртуален POS не е конфигуриран.");
  },
  async parseWebhook() {
    throw new Error("Банковият виртуален POS не е конфигуриран.");
  },
};

export const PROVIDERS = { mock: mockProvider, stripe: stripeProvider, bank_vpos: bankVposProvider } as const;

export function getProvider(id: string): PaymentProvider | null {
  return (PROVIDERS as Record<string, PaymentProvider>)[id] ?? null;
}

export function availableProviders(): PaymentProvider[] {
  return Object.values(PROVIDERS).filter((p) => p.isAvailable());
}
