export type PaymentOutcome = "SUCCEEDED" | "FAILED" | "CANCELLED" | "PENDING" | "REFUNDED";

export type ProviderEvent = {
  provider: string;
  providerEventId: string; // уникален идентификатор на събитието (idempotency)
  paymentId: string; // вътрешен Payment.id
  providerTransactionId: string;
  outcome: PaymentOutcome;
  amountCents: number;
  currency: string;
  failureReason?: string;
};

export interface PaymentProvider {
  id: "mock" | "stripe" | "bank_vpos";
  label: string;
  isAvailable(): boolean;
  statusText(): string;
  /** Създава плащане при доставчика и връща адрес за пренасочване на клиента. */
  createPayment(input: { paymentId: string; orderNumber: string; amountCents: number; currency: string; customerEmail: string }): Promise<{ redirectUrl: string; providerTransactionId: string }>;
  refund(input: { providerTransactionId: string; amountCents: number }): Promise<{ providerRefundId: string }>;
  /** Валидира подписа на webhook и връща нормализирано събитие. */
  parseWebhook(rawBody: string, headers: Headers): Promise<ProviderEvent>;
}
