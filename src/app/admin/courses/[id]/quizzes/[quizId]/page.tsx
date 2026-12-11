import { notFound, redirect } from "next/navigation";
import { ArrowDown, ArrowUp } from "lucide-react";
import { AdminHeader } from "@/components/admin/admin-ui";
import { Alert, Card, Badge } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { requireUser } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { questionAction, quizAction } from "@/features/admin/course-actions";
import { canEditCourse } from "@/services/admin/course-access";

export const metadata = { title: "Редакция на тест" };
const TYPES = { SINGLE: "Един верен отговор", MULTIPLE: "Няколко верни отговора", TRUE_FALSE: "Вярно / невярно", TEXT: "Свободен текст (ръчна проверка)" };

function QuestionForm({ quizId, q }: { quizId: string; q?: { id: string; type: string; prompt: string; points: number; explanation: string | null; options: { label: string; isCorrect: boolean }[] } }) {
  const optionsText = q?.options.map((o) => `${o.isCorrect ? "* " : ""}${o.label}`).join("\n") ?? "";
  const tfTrue = q?.type === "TRUE_FALSE" ? q.options.find((o) => o.isCorrect)?.label === "Вярно" : true;
  const p = q?.id ?? "new";
  return (
    <form action={questionAction} className="grid gap-3 md:grid-cols-[1fr_14rem]">
      <input type="hidden" name="quizId" value={quizId} /><input type="hidden" name="op" value="save" />
      {q && <input type="hidden" name="questionId" value={q.id} />}
      <div className="space-y-3">
        <label className="block text-sm font-semibold" htmlFor={`p-${p}`}>Въпрос</label>
        <Textarea id={`p-${p}`} name="prompt" rows={2} defaultValue={q?.prompt} maxLength={1000} required />
        <label className="block text-sm font-semibold" htmlFor={`o-${p}`}>Отговори — по един на ред, верните започват със „*“ (за избор)</label>
        <Textarea id={`o-${p}`} name="options" rows={4} defaultValue={optionsText} placeholder={"* Верен отговор\nГрешен отговор"} className="font-mono text-[14px]" />
        <label className="block text-sm font-semibold" htmlFor={`e-${p}`}>Обяснение след отговор (по избор)</label>
        <Input id={`e-${p}`} name="explanation" defaultValue={q?.explanation ?? ""} maxLength={1000} />
      </div>
      <div className="space-y-3">
        <label className="block text-sm font-semibold" htmlFor={`t-${p}`}>Вид</label>
        <Select id={`t-${p}`} name="type" defaultValue={q?.type ?? "SINGLE"}>{Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <fieldset className="text-sm"><legend className="font-semibold">За „Вярно / невярно“</legend>
          <label className="mr-4"><input type="radio" name="tf" value="true" defaultChecked={tfTrue} className="mr-1 accent-[var(--color-brand)]" />Вярно</label>
          <label><input type="radio" name="tf" value="false" defaultChecked={!tfTrue} className="mr-1 accent-[var(--color-brand)]" />Невярно</label>
        </fieldset>
        <label className="block text-sm font-semibold" htmlFor={`pt-${p}`}>Точки</label>
        <Input id={`pt-${p}`} name="points" type="number" min={1} max={100} defaultValue={q?.points ?? 1} />
        <Button type="submit" variant={q ? "outline" : "primary"} size="sm" className="w-full">{q ? "Запази въпроса" : "Добави въпрос"}</Button>
      </div>
    </form>
  );
}

export default async function QuizEditor({ params, searchParams }: { params: Promise<{ id: string; quizId: string }>; searchParams: Promise<{ saved?: string; error?: string; notice?: string }> }) {
  const { id, quizId } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/admin/courses/${id}`);
  if (!(await canEditCourse(user, id, "quizzes"))) redirect("/admin/forbidden");
  const quiz = await db.quiz.findUnique({ where: { id: quizId }, include: { questions: { orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" } }, _count: { select: { answers: true } } } }, course: { select: { title: true } }, _count: { select: { attempts: true } } } });
  if (!quiz || quiz.courseId !== id) notFound();
  const lessons = await db.lesson.findMany({ where: { section: { courseId: id } }, orderBy: [{ section: { sortOrder: "asc" } }, { sortOrder: "asc" }], select: { id: true, title: true } });
  return (
    <div className="max-w-4xl">
      <AdminHeader back={{ href: `/admin/courses/${id}?tab=quizzes`, label: quiz.course.title }} title={quiz.title} description={`${quiz.questions.length} въпроса · ${quiz._count.attempts} опита`} />
      {sp.saved && <Alert tone="success" className="mb-4">Запазено.</Alert>}
      {sp.error && <Alert tone="error" className="mb-4">{sp.error.slice(0, 200)}</Alert>}
      {sp.notice && <Alert tone="warning" className="mb-4">{sp.notice.slice(0, 200)}</Alert>}
      <Card className="mb-8 p-6">
        <h2 className="mb-4 font-bold">Настройки</h2>
        <form action={quizAction} className="grid gap-4 md:grid-cols-2">
          <input type="hidden" name="courseId" value={id} /><input type="hidden" name="quizId" value={quizId} /><input type="hidden" name="op" value="save" />
          <label className="text-sm font-semibold md:col-span-2">Заглавие<Input name="title" defaultValue={quiz.title} maxLength={160} className="mt-1" /></label>
          <label className="text-sm font-semibold md:col-span-2">Описание<Textarea name="description" defaultValue={quiz.description ?? ""} rows={2} className="mt-1" /></label>
          <label className="text-sm font-semibold">Праг за преминаване (%)<Input name="passingScore" type="number" min={0} max={100} defaultValue={quiz.passingScore} className="mt-1" /></label>
          <label className="text-sm font-semibold">Максимален брой опити (празно = без ограничение)<Input name="maxAttempts" type="number" min={1} defaultValue={quiz.maxAttempts ?? ""} className="mt-1" /></label>
          <label className="text-sm font-semibold">Ограничение във времето (минути)<Input name="timeLimitMinutes" type="number" min={1} defaultValue={quiz.timeLimitMinutes ?? ""} className="mt-1" /></label>
          <label className="text-sm font-semibold">Показване на верните отговори
            <Select name="showAnswers" defaultValue={quiz.showAnswers} className="mt-1"><option value="NEVER">Никога</option><option value="AFTER_SUBMIT">След предаване</option><option value="AFTER_PASS">След успешно преминаване</option></Select>
          </label>
          <label className="text-sm font-semibold md:col-span-2">Свързан урок
            <Select name="lessonId" defaultValue={quiz.lessonId ?? ""} className="mt-1"><option value="">— (самостоятелен тест)</option>{lessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</Select>
          </label>
          <Checkbox name="shuffleQuestions" label="Разбъркване на въпросите" defaultChecked={quiz.shuffleQuestions} />
          <Checkbox name="isRequired" label="Задължителен за сертификат" defaultChecked={quiz.isRequired} />
          <Checkbox name="isPublished" label="Видим за курсистите" defaultChecked={quiz.isPublished} />
          <div className="md:col-span-2"><Button type="submit">Запази настройките</Button></div>
        </form>
      </Card>
      <h2 className="mb-4 text-lg font-bold">Въпроси</h2>
      <div className="space-y-4">
        {quiz.questions.map((q, i) => (
          <Card key={q.id} className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="font-semibold text-muted">Въпрос {i + 1}</span>
              {q._count.answers > 0 && <Badge tone="neutral">{q._count.answers} отговора — опциите са заключени</Badge>}
              <span className="flex-1" />
              {(["up", "down"] as const).map((op) => (
                <form key={op} action={questionAction}><input type="hidden" name="quizId" value={quizId} /><input type="hidden" name="questionId" value={q.id} /><input type="hidden" name="op" value={op} />
                  <button type="submit" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface disabled:opacity-30" disabled={(op === "up" && i === 0) || (op === "down" && i === quiz.questions.length - 1)} aria-label={op === "up" ? "Нагоре" : "Надолу"}>{op === "up" ? <ArrowUp className="h-4 w-4" aria-hidden /> : <ArrowDown className="h-4 w-4" aria-hidden />}</button>
                </form>
              ))}
              <form action={questionAction}><input type="hidden" name="quizId" value={quizId} /><input type="hidden" name="questionId" value={q.id} /><input type="hidden" name="op" value="delete" /><Button type="submit" variant="ghost" size="sm">Изтрий</Button></form>
            </div>
            <QuestionForm quizId={quizId} q={q} />
          </Card>
        ))}
        <Card className="border-dashed p-5"><p className="mb-3 font-semibold">Нов въпрос</p><QuestionForm quizId={quizId} /></Card>
      </div>
      <form action={quizAction} className="mt-10 border-t border-line pt-6">
        <input type="hidden" name="courseId" value={id} /><input type="hidden" name="quizId" value={quizId} /><input type="hidden" name="op" value="delete" />
        <Button type="submit" variant="danger" size="sm">Изтрий теста</Button>
      </form>
    </div>
  );
}
