import "server-only";
import { db } from "@/lib/db";
import { accessStateOf } from "@/services/access";

/** Кои курсове притежава/харесва текущият потребител (за картите в каталога). */
export async function viewerCourseState(userId: string | null | undefined) {
  if (!userId) return { owned: new Set<string>(), favorites: new Set<string>() };
  const [accesses, favs] = await Promise.all([
    db.courseAccess.findMany({ where: { userId }, select: { courseId: true, status: true, expiresAt: true, startsAt: true } }),
    db.favorite.findMany({ where: { userId }, select: { courseId: true } }),
  ]);
  return {
    owned: new Set(accesses.filter((a) => accessStateOf(a) === "ACTIVE").map((a) => a.courseId)),
    favorites: new Set(favs.map((f) => f.courseId)),
  };
}
