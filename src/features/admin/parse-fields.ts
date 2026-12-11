import "server-only";
import type { FieldDef } from "@/features/admin/resource-defs";
import { sofiaLocalToUtc } from "@/lib/datetime";
import { slugify } from "@/lib/format";

export function parseMoney(v: string): number | null {
  const clean = v.replace(/\s/g, "").replace(",", ".").replace("€", "");
  if (!clean) return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return NaN;
  return Math.round(parseFloat(clean) * 100);
}

/** Валидира и преобразува стойностите от формата според описанието на полетата. */
export function parseFields(fields: FieldDef[], fd: FormData) {
  const data: Record<string, unknown> = {};
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const raw = fd.get(f.name);
    const str = typeof raw === "string" ? raw.trim() : "";
    const req = () => (errors[f.name] = "Полето е задължително.");
    switch (f.type) {
      case "bool":
        data[f.name] = raw === "on";
        break;
      case "number": {
        if (!str) { if (f.required) req(); else data[f.name] = f.name === "sortOrder" || f.name === "perUserLimit" ? (f.name === "perUserLimit" ? 1 : 0) : null; break; }
        const n = Number(str);
        if (!Number.isInteger(n) || n < 0 || n > 10_000_000) errors[f.name] = "Въведете цяло неотрицателно число.";
        else data[f.name] = n;
        break;
      }
      case "money": {
        const c = parseMoney(str);
        if (c === null) { if (f.required) req(); else data[f.name] = f.name === "priceCents" ? 0 : null; }
        else if (Number.isNaN(c)) errors[f.name] = "Невалидна сума. Пример: 49 или 49,90";
        else data[f.name] = c;
        break;
      }
      case "datetime": {
        if (!str) { if (f.required) req(); else data[f.name] = null; break; }
        const d = sofiaLocalToUtc(str);
        if (!d) errors[f.name] = "Невалидна дата.";
        else data[f.name] = d;
        break;
      }
      case "list": {
        const items = str.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 30).map((s) => s.slice(0, 300));
        data[f.name] = items.length ? JSON.stringify(items) : null;
        break;
      }
      case "slug": {
        const src = str || slugify(String(fd.get(f.from ?? "title") ?? ""));
        const s = slugify(src).slice(0, 120);
        if (!s) req();
        else data[f.name] = s;
        break;
      }
      case "url": {
        if (!str) { data[f.name] = null; break; }
        if (!/^(https:\/\/|http:\/\/|\/)[^\s<>"']{1,500}$/.test(str) || /^\/\//.test(str)) errors[f.name] = "Въведете валиден адрес (https://… или /път).";
        else data[f.name] = str;
        break;
      }
      case "select": {
        if (!str) { if (f.required) req(); else data[f.name] = null; break; }
        if (f.options && !f.options.some((o) => o.value === str)) errors[f.name] = "Невалидна стойност.";
        else data[f.name] = str;
        break;
      }
      case "relation":
        data[f.name] = str ? str.slice(0, 40) : null;
        break;
      default: {
        const max = f.max ?? (f.type === "markdown" ? 50_000 : f.type === "textarea" ? 5000 : 300);
        if (!str) { if (f.required) req(); else data[f.name] = null; }
        else if (str.length > max) errors[f.name] = `Максимум ${max} символа.`;
        else data[f.name] = str;
      }
    }
  }
  return { data, errors };
}

