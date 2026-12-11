"use client";

import { useActionState } from "react";
import { createCourseAction } from "@/features/admin/course-actions";
import type { FormState } from "@/lib/validation/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/misc";

export function CreateCourseForm() {
  const [s, action, pending] = useActionState<FormState, FormData>(createCourseAction, {});
  return (
    <form action={action} className="max-w-xl space-y-5">
      {s.error && <Alert tone="error">{s.error}</Alert>}
      <Field label="Заглавие на курса" error={s.fieldErrors?.title} hint="Можете да го промените по-късно." required>{(p) => <Input {...p} name="title" maxLength={160} autoFocus required />}</Field>
      <Button type="submit" loading={pending}>Създай чернова</Button>
    </form>
  );
}
