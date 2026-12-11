import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";

export const uid = () => randomUUID().replace(/-/g, "").slice(0, 12);

export async function makeUser(over: Partial<{ email: string; role: "STUDENT" | "INSTRUCTOR" | "EDITOR" | "ADMIN" | "OWNER" }> = {}) {
  return db.user.create({
    data: { email: over.email ?? `u-${uid()}@example.test`, firstName: "Тест", lastName: "Потребител", passwordHash: "x", role: over.role ?? "STUDENT", emailVerifiedAt: new Date() },
  });
}

export async function makeCourse(over: Record<string, unknown> = {}) {
  const slug = `kurs-${uid()}`;
  const course = await db.course.create({
    data: {
      slug, title: `Курс ${slug}`, shortDescription: "Кратко описание", status: "PUBLISHED", priceCents: 4900, accessType: "UNLIMITED", publishedAt: new Date(),
      sections: { create: { title: "Модул 1", sortOrder: 0, lessons: { create: [{ slug: "urok-1", title: "Урок 1", type: "TEXT", content: "Текст", durationSeconds: 60, sortOrder: 0 }, { slug: "urok-2", title: "Урок 2", type: "TEXT", content: "Текст", durationSeconds: 60, sortOrder: 1 }] } } },
      ...over,
    },
    include: { sections: { include: { lessons: true } } },
  });
  return course;
}
