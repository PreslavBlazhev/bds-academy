import { vi } from "vitest";

// Минимални заместители на Next.js API-тата, които изискват HTTP заявка.
const jar = new Map<string, { name: string; value: string }>();
export const testCookies = jar;
export const testHeaders = new Map<string, string>([["x-forwarded-for", "203.0.113.10"], ["user-agent", "vitest"]]);

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => jar.get(n),
    getAll: () => [...jar.values()],
    has: (n: string) => jar.has(n),
    set: (n: string | { name: string; value: string }, v?: string) => {
      if (typeof n === "object") jar.set(n.name, { name: n.name, value: n.value });
      else jar.set(n, { name: n, value: v ?? "" });
    },
    delete: (n: string) => jar.delete(n),
  }),
  headers: async () => ({ get: (n: string) => testHeaders.get(n.toLowerCase()) ?? null }),
}));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error(`NEXT_REDIRECT:${url}`), { digest: `NEXT_REDIRECT;${url}` });
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
