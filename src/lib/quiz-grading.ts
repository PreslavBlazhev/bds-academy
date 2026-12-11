// Чиста логика за оценяване (тестваема). Изпълнява се само на сървъра.
export type GradableQuestion = {
  id: string;
  type: "SINGLE" | "MULTIPLE" | "TRUE_FALSE" | "TEXT";
  points: number;
  options: { id: string; isCorrect: boolean }[];
};

export type SubmittedAnswer = { questionId: string; optionIds?: string[]; text?: string };

export function gradeQuestion(q: GradableQuestion, a: SubmittedAnswer | undefined) {
  if (q.type === "TEXT") {
    return { isCorrect: null as boolean | null, points: 0, needsReview: true };
  }
  const valid = new Set(q.options.map((o) => o.id));
  const selected = [...new Set((a?.optionIds ?? []).filter((id) => valid.has(id)))];
  const correct = q.options.filter((o) => o.isCorrect).map((o) => o.id);
  if (q.type !== "MULTIPLE" && selected.length > 1) return { isCorrect: false, points: 0, needsReview: false };
  const isCorrect = selected.length === correct.length && selected.every((id) => correct.includes(id));
  return { isCorrect, points: isCorrect ? q.points : 0, needsReview: false };
}

export function gradeAttempt(questions: GradableQuestion[], answers: SubmittedAnswer[], passingScore: number) {
  const byId = new Map(answers.map((a) => [a.questionId, a]));
  let points = 0;
  let max = 0;
  let needsReview = false;
  const results = questions.map((q) => {
    const r = gradeQuestion(q, byId.get(q.id));
    max += q.points;
    points += r.points;
    if (r.needsReview) needsReview = true;
    return { questionId: q.id, ...r };
  });
  const percent = max > 0 ? Math.round((points / max) * 100) : 0;
  return { results, points, max, percent, needsReview, passed: needsReview ? null : percent >= passingScore };
}

/** Детерминистично разбъркване по seed (за запазване на реда при опита). */
export function shuffle<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
