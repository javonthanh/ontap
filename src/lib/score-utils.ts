import { QuizAttempt } from "./quiz-types";

export type AggregateMode = "best" | "latest" | "all";

export interface ScoreBucket {
  label: string;
  min: number;
  max: number;
  count: number;
  percent: number;
}

export function calcScore10(correct: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Number(((correct / total) * 10).toFixed(2));
}

export function aggregateAttemptsByStudent(
  attempts: QuizAttempt[],
  mode: AggregateMode
): QuizAttempt[] {
  const completed = attempts.filter((a) => a.status === "completed");
  if (mode === "all") return completed;

  const map = new Map<string, QuizAttempt>();
  for (const item of completed) {
    const key = `${item.class_name.trim().toLowerCase()}__${item.student_name
      .trim()
      .toLowerCase()}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
      continue;
    }

    if (mode === "best") {
      const better =
        Number(item.score_10) > Number(prev.score_10) ||
        (Number(item.score_10) === Number(prev.score_10) &&
          item.duration_seconds < prev.duration_seconds);
      if (better) map.set(key, item);
    } else {
      const prevTime = new Date(prev.submitted_at ?? prev.started_at).getTime();
      const itemTime = new Date(item.submitted_at ?? item.started_at).getTime();
      if (itemTime >= prevTime) map.set(key, item);
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => Number(b.score_10) - Number(a.score_10)
  );
}

export function buildScoreDistribution(attempts: QuizAttempt[]): ScoreBucket[] {
  const ranges = [
    { label: "< 5.0", min: 0, max: 4.99 },
    { label: "5.0 - 6.4", min: 5, max: 6.49 },
    { label: "6.5 - 7.9", min: 6.5, max: 7.99 },
    { label: "8.0 - 8.9", min: 8, max: 8.99 },
    { label: "9.0 - 10", min: 9, max: 10 },
  ];

  const total = attempts.length || 1;
  return ranges.map((r) => {
    const count = attempts.filter((a) => {
      const s = Number(a.score_10);
      return s >= r.min && s <= r.max;
    }).length;
    return {
      ...r,
      count,
      percent: attempts.length ? Math.round((count / total) * 100) : 0,
    };
  });
}

export function getStudentIdentityKey(
  item: Pick<
    QuizAttempt,
    "student_code" | "school_name" | "class_name" | "student_name"
  >
): string {
  const code = (item.student_code ?? "").trim().toLowerCase();
  if (code) return `code:${code}`;
  return [
    (item.school_name ?? "").trim().toLowerCase(),
    (item.class_name ?? "").trim().toLowerCase(),
    (item.student_name ?? "").trim().toLowerCase(),
  ].join("__");
}
