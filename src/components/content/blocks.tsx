import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { CourseCard } from "@/components/courses/course-card";
import type { CourseCardData } from "@/services/catalog";
import { getCurrentUser } from "@/lib/auth/current";
import { viewerCourseState } from "@/services/viewer";

/** Решетка от курсове с отчитане на собственост/любими за текущия потребител. */
export async function CourseGrid({ courses, headingLevel = "h3" }: { courses: CourseCardData[]; headingLevel?: "h2" | "h3" }) {
  const user = await getCurrentUser();
  const viewer = await viewerCourseState(user?.id);
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((c) => <CourseCard key={c.id} course={c} owned={viewer.owned.has(c.id)} favorite={viewer.favorites.has(c.id)} headingLevel={headingLevel} />)}
    </div>
  );
}

/** Ред в списък: заглавие, описание, мета, стрелка. Използва се вместо еднакви карти с икони. */
export function ListRow({ href, title, meta, children, aside }: { href: string; title: string; meta?: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="group flex items-start gap-5 rounded-[var(--radius-card)] px-1 py-5 transition-colors hover:bg-surface sm:px-4">
        {aside}
        <div className="min-w-0 flex-1">
          {meta && <p className="mb-1 text-sm text-muted">{meta}</p>}
          <h2 className="text-lg font-bold text-ink group-hover:text-brand-hover">{title}</h2>
          {children && <div className="mt-1.5 text-[15px] text-body">{children}</div>}
        </div>
        <ArrowRight className="mt-1.5 h-5 w-5 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
      </Link>
    </li>
  );
}
