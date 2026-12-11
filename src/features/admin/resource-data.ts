import "server-only";
import { db } from "@/lib/db";
import type { FieldDef, ResourceDef } from "@/features/admin/resource-defs";
import type { RelationOptions } from "@/components/admin/resource-form";
import { utcToSofiaLocal } from "@/lib/datetime";
import { parseJsonList } from "@/lib/format";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const model = (name: string) => (db as unknown as Record<string, any>)[name];

export async function listResource(def: ResourceDef, q: string, page: number, size = 25) {
  const where = q ? { OR: def.search.map((f) => ({ [f]: { contains: q } })) } : {};
  const [rows, total] = await Promise.all([
    model(def.model).findMany({ where, orderBy: def.orderBy, skip: (page - 1) * size, take: size }),
    model(def.model).count({ where }),
  ]);
  return { rows: rows as Record<string, unknown>[], total, pageCount: Math.max(1, Math.ceil(total / size)) };
}

export async function getResourceRow(def: ResourceDef, id: string) {
  return (await model(def.model).findUnique({ where: { [def.idField ?? "id"]: id } })) as Record<string, unknown> | null;
}

/** Стойности за формата (низове за input полетата). */
export function formValues(fields: FieldDef[], row: Record<string, unknown> | null, defaults: Record<string, unknown> = {}) {
  const out: Record<string, string | boolean> = {};
  for (const f of fields) {
    const v = row ? row[f.name] : defaults[f.name];
    if (f.type === "bool") out[f.name] = Boolean(v);
    else if (v == null) out[f.name] = "";
    else if (f.type === "datetime") out[f.name] = utcToSofiaLocal(v as Date);
    else if (f.type === "money") out[f.name] = ((v as number) / 100).toFixed(2).replace(".", ",");
    else if (f.type === "list") out[f.name] = parseJsonList(v as string).join("\n");
    else out[f.name] = String(v);
  }
  return out;
}

export async function relationOptions(fields: FieldDef[]): Promise<RelationOptions> {
  const need = new Set(fields.filter((f) => f.type === "relation").map((f) => f.relation));
  const out: RelationOptions = {};
  if (need.has("category")) out.category = (await db.category.findMany({ orderBy: { name: "asc" } })).map((c) => ({ value: c.id, label: c.name }));
  if (need.has("course")) out.course = (await db.course.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } })).map((c) => ({ value: c.id, label: c.title }));
  if (need.has("instructor")) out.instructor = (await db.instructor.findMany({ orderBy: { name: "asc" } })).map((c) => ({ value: c.id, label: c.name }));
  return out;
}
