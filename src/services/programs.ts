import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { getCourseCards } from "@/services/catalog";

export const getProgram = cache(async (slug: string) => {
  const p = await db.program.findUnique({
    where: { slug },
    include: { modules: { orderBy: { sortOrder: "asc" }, include: { module: { include: { courses: { orderBy: { sortOrder: "asc" }, select: { courseId: true } } } } } } },
  });
  if (!p || p.status !== "PUBLISHED") return null;
  const ids = p.modules.flatMap((m) => m.module.courses.map((c) => c.courseId));
  const cards = await getCourseCards({ id: { in: ids } }, 100);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const modules = p.modules
    .filter((m) => m.module.status === "PUBLISHED")
    .map((m) => ({ ...m.module, courses: m.module.courses.map((c) => byId.get(c.courseId)).filter((c): c is NonNullable<typeof c> => !!c) }));
  const totalSeconds = modules.flatMap((m) => m.courses).reduce((s, c) => s + c.durationSeconds, 0);
  return { ...p, modules, courseCount: new Set(modules.flatMap((m) => m.courses.map((c) => c.id))).size, totalSeconds };
});
