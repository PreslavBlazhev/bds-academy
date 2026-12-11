import { BookOpen } from "lucide-react";
import { DashHeader } from "@/components/dashboard/dash-header";
import { MyCourseCard } from "@/components/dashboard/my-course-card";
import { EmptyState } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/current";
import { myCourses } from "@/services/student";

export const metadata = { title: "Моите курсове" };

export default async function MyCoursesPage() {
  const user = await requireUser("/dashboard/courses");
  const courses = await myCourses(user.id);
  const groups = [
    { title: "В процес", items: courses.filter((c) => c.state === "ACTIVE" && !c.completedAt) },
    { title: "Завършени", items: courses.filter((c) => c.state === "ACTIVE" && c.completedAt) },
    { title: "Изтекъл или прекратен достъп", items: courses.filter((c) => c.state !== "ACTIVE") },
  ].filter((g) => g.items.length);
  return (
    <>
      <DashHeader title="Моите курсове" />
      {courses.length === 0 ? (
        <EmptyState icon={BookOpen} title="Още нямате курсове" action={<LinkButton href="/courses">Разгледай каталога</LinkButton>}>Записаните и закупените курсове ще се появят тук.</EmptyState>
      ) : (
        <div className="space-y-10">
          {groups.map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h2 className="mb-4 text-lg font-bold">{g.title} <span className="font-normal text-muted">({g.items.length})</span></h2>
              <div className="space-y-4">{g.items.map((c) => <MyCourseCard key={c.accessId} c={c} />)}</div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
