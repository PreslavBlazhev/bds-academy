import { z } from "zod";

export function normalizeEmail(email: string) {
  return email.normalize("NFKC").trim().toLowerCase();
}

const COMMON = new Set([
  "password", "password1", "password123", "1234567890", "qwertyuiop", "123456789a", "iloveyou12", "parola1234", "1q2w3e4r5t", "qwerty1234", "admin12345", "letmein123",
]);

export const emailSchema = z
  .string({ error: "Въведете имейл адрес." })
  .trim()
  .min(1, "Въведете имейл адрес.")
  .max(254, "Имейлът е твърде дълъг.")
  .email("Въведете валиден имейл адрес.")
  .transform(normalizeEmail);

export const passwordSchema = z
  .string({ error: "Въведете парола." })
  .min(10, "Паролата трябва да е поне 10 символа. Може да е фраза от няколко думи.")
  .max(128, "Паролата може да е най-много 128 символа.")
  .refine((p) => !COMMON.has(p.toLowerCase()), "Тази парола е твърде често срещана. Изберете друга.")
  .refine((p) => new Set(p).size >= 4, "Паролата е твърде проста.");

const nameSchema = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Въведете ${label}.`)
    .max(60, `${label[0].toUpperCase()}${label.slice(1)} е твърде дълго.`)
    .regex(/^[\p{L}\p{M}' .-]+$/u, `${label[0].toUpperCase()}${label.slice(1)} съдържа непозволени символи.`);

export const registerSchema = z
  .object({
    firstName: nameSchema("име"),
    lastName: nameSchema("фамилия"),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal("on", { error: "Необходимо е да приемете общите условия." }),
    marketing: z.string().optional(),
    returnTo: z.string().max(512).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Паролите не съвпадат." })
  .refine((d) => !d.password.toLowerCase().includes(d.email.split("@")[0]) || d.email.split("@")[0].length < 4, {
    path: ["password"],
    message: "Паролата не трябва да съдържа имейла Ви.",
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Въведете парола.").max(128),
  rememberMe: z.string().optional(),
  returnTo: z.string().max(512).optional(),
});

export const resetSchema = z
  .object({
    token: z.string().min(20).max(100),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Паролите не съвпадат." });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Въведете текущата парола.").max(128),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Паролите не съвпадат." });

export type FormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
