import { describe, expect, it } from "vitest";
import { gradeAttempt, gradeQuestion, shuffle, type GradableQuestion } from "@/lib/quiz-grading";

const single: GradableQuestion = { id: "q1", type: "SINGLE", points: 1, options: [{ id: "a", isCorrect: true }, { id: "b", isCorrect: false }] };
const multi: GradableQuestion = { id: "q2", type: "MULTIPLE", points: 2, options: [{ id: "x", isCorrect: true }, { id: "y", isCorrect: true }, { id: "z", isCorrect: false }] };
const text: GradableQuestion = { id: "q3", type: "TEXT", points: 3, options: [] };

describe("оценяване на тестове", () => {
  it("единичен избор", () => {
    expect(gradeQuestion(single, { questionId: "q1", optionIds: ["a"] }).isCorrect).toBe(true);
    expect(gradeQuestion(single, { questionId: "q1", optionIds: ["a", "b"] }).isCorrect).toBe(false);
  });
  it("множествен избор изисква всички верни и нито един грешен", () => {
    expect(gradeQuestion(multi, { questionId: "q2", optionIds: ["x", "y"] }).points).toBe(2);
    expect(gradeQuestion(multi, { questionId: "q2", optionIds: ["x"] }).points).toBe(0);
    expect(gradeQuestion(multi, { questionId: "q2", optionIds: ["x", "y", "z"] }).points).toBe(0);
  });
  it("игнорира несъществуващи опции (манипулирана заявка)", () =>
    expect(gradeQuestion(single, { questionId: "q1", optionIds: ["a", "hack"] }).isCorrect).toBe(true));
  it("текстовите въпроси изискват ръчна проверка", () => {
    const r = gradeAttempt([single, text], [{ questionId: "q1", optionIds: ["a"] }], 50);
    expect(r.needsReview).toBe(true);
    expect(r.passed).toBeNull();
  });
  it("процент и праг", () => {
    const r = gradeAttempt([single, multi], [{ questionId: "q1", optionIds: ["a"] }], 50);
    expect(r.percent).toBe(33);
    expect(r.passed).toBe(false);
  });
  it("детерминистично разбъркване", () => {
    expect(shuffle([1, 2, 3, 4, 5], "seed")).toEqual(shuffle([1, 2, 3, 4, 5], "seed"));
    expect(shuffle([1, 2, 3, 4, 5], "seed").sort()).toEqual([1, 2, 3, 4, 5]);
  });
});
