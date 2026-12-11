import { AdminHeader } from "@/components/admin/admin-ui";
import { CreateCourseForm } from "@/components/admin/create-course-form";
import { requirePermission } from "@/lib/auth/current";

export const metadata = { title: "Нов курс" };

export default async function NewCourse() {
  await requirePermission("courses.manage_all");
  return (
    <>
      <AdminHeader back={{ href: "/admin/courses", label: "Курсове" }} title="Нов курс" description="Курсът се създава като чернова и не е видим, докато не го публикувате." />
      <CreateCourseForm />
    </>
  );
}
