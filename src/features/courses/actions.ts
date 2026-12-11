"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/current";
import { enrollFree } from "@/services/orders";

const id = z.string().min(5).max(40);

export async function toggleFavoriteAction(courseId: string) {
  const user = await getCurrentUser();
  if (!user) return { needsLogin: true };
  const cid = id.parse(courseId);
  const existing = await db.favorite.findUnique({ where: { userId_courseId: { userId: user.id, courseId: cid } } });
  if (existing) await db.favorite.delete({ where: { userId_courseId: { userId: user.id, courseId: cid } } });
  else {
    const course = await db.course.findUnique({ where: { id: cid }, select: { status: true } });
    if (!course || course.status !== "PUBLISHED") return { error: "Курсът не е наличен." };
    await db.favorite.create({ data: { userId: user.id, courseId: cid } });
  }
  revalidatePath("/dashboard/favorites");
  return { favorite: !existing };
}

export async function enrollFreeAction(fd: FormData) {
  const courseId = id.parse(fd.get("courseId"));
  const user = await getCurrentUser();
  const course = await db.course.findUnique({ where: { id: courseId }, select: { slug: true } });
  if (!course) redirect("/courses");
  if (!user) redirect(`/login?returnTo=${encodeURIComponent(`/courses/${course.slug}`)}`);
  await enrollFree(user, courseId);
  redirect(`/learn/${course.slug}`);
}
