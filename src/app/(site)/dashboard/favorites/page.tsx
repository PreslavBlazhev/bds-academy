import { Heart } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { EmptyState } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { CourseCard } from "@/components/courses/course-card";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { getCourseCards } from "@/services/catalog";
import { viewerCourseState } from "@/services/viewer";

export const metadata = { title: "Любими" };

export default async function FavoritesPage() {
  const user = await requireUser("/dashboard/favorites");
  const favs = await db.favorite.findMany({ where: { userId: user.id }, select: { courseId: true } });
  const [cards, viewer] = await Promise.all([getCourseCards({ id: { in: favs.map((f) => f.courseId) } }, 100), viewerCourseState(user.id)]);
  return (
    <>
      <DashHeader title="Любими курсове" />
      {cards.length === 0 ? (
        <EmptyState icon={Heart} title="Нямате любими курсове" action={<LinkButton href="/courses">Разгледай каталога</LinkButton>}>Натиснете сърцето на курс, за да го запазите тук.</EmptyState>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{cards.map((c) => <CourseCard key={c.id} course={c} favorite owned={viewer.owned.has(c.id)} headingLevel="h2" />)}</div>
      )}
    </>
  );
}
