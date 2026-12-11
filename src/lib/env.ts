import "server-only";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1),
  APP_SECRET: z.string().min(32, "APP_SECRET трябва да е поне 32 символа"),
  APP_ENCRYPTION_KEY: z.string().min(40, "APP_ENCRYPTION_KEY трябва да е 32 байта в base64"),
  STORAGE_DIR: z.string().default("./storage"),
  EMAIL_TRANSPORT: z.enum(["capture", "smtp"]).default("capture"),
  EMAIL_FROM: z.string().default("BDS Academy <no-reply@example.test>"),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_SECURE: z.string().optional(),
  PAYMENT_PROVIDER: z.enum(["mock", "stripe", "bank_vpos"]).default("mock"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  BANK_VPOS_MERCHANT_ID: z.string().optional(),
  BANK_VPOS_SECRET: z.string().optional(),
  ALLOW_DEMO_SEED: z.string().optional(),
});

type Env = z.infer<typeof schema>;
let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Невалидна конфигурация на средата: ${fields}. Изпълни \`npm run setup:local\`.`);
  }
  cached = parsed.data;
  return cached;
}

export const isProduction = () => process.env.NODE_ENV === "production";
