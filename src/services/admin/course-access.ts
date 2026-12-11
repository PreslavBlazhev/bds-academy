import "server-only";
import { db } from "@/lib/db";
import { ForbiddenError, type CurrentUser } from "@/lib/auth/current";
import { can } from "@/lib/permissions";
import { INSTRUCTOR_TABS, type CourseTab } from "@/features/admin/course-defs";

/** Проверка на правата за курс: всички курсове (админ) или само възложени (преподавател). */
export async function assertCourseAccess(user: CurrentUser, courseId: string, tab?: CourseTab) {
  if (can(user.role, "courses.manage_all")) return;
  if (!can(user.role, "courses.manage_assigned")) throw new ForbiddenError();
  const assigned = await db.courseInstructor.findFirst({ where: { courseId, userId: user.id } });
  if (!assigned) throw new ForbiddenError("Курсът не Ви е възложен.");
  if (tab && !INSTRUCTOR_TABS.includes(tab)) throw new ForbiddenError("Този раздел се редактира от администратор.");
}

export async function canEditCourse(user: CurrentUser, courseId: string, tab?: CourseTab) {
  try {
    await assertCourseAccess(user, courseId, tab);
    return true;
  } catch {
    return false;
  }
}
