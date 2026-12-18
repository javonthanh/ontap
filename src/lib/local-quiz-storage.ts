import { QuizQuestion, QuizRecord } from "./quiz-types";

const LOCAL_QUIZZES_KEY = "study_app_local_quizzes_v1";

export interface ShuffledQuizQuestion extends QuizQuestion {
  originalIndex: number;
  /** Với single/multiple: optionOrder[displayIdx] = originalIdx */
  optionOrder?: number[];
  /** Với matching: rightOrder chứa danh sách vế phải đã xáo trộn */
  shuffledRightOptions?: string[];
  /** Với drag_fill: danh sách từ khóa đã xáo trộn */
  shuffledWordPool?: string[];
}

export function getLocalQuizzesMap(): Record<
  string,
  QuizRecord & { syncedAt: string }
> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(LOCAL_QUIZZES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveQuizToLocal(quiz: QuizRecord) {
  if (typeof window === "undefined") return;
  const map = getLocalQuizzesMap();
  map[quiz.id] = {
    ...quiz,
    syncedAt: new Date().toISOString(),
  };
  localStorage.setItem(LOCAL_QUIZZES_KEY, JSON.stringify(map));
}

export function getLocalQuizById(
  id: string
): (QuizRecord & { syncedAt: string }) | null {
  const map = getLocalQuizzesMap();
  return map[id] ?? null;
}

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Xáo trộn thứ tự câu hỏi và xáo trộn đáp án bên trong từng câu */
export function buildShuffledQuestions(
  questions: QuizQuestion[]
): ShuffledQuizQuestion[] {
  const indexed = questions.map((q, originalIndex) => {
    const item: ShuffledQuizQuestion = {
      ...JSON.parse(JSON.stringify(q)),
      originalIndex,
    };

    if (
      (q.type === "single" || q.type === "multiple") &&
      Array.isArray(q.options)
    ) {
      const order = shuffleArray(q.options.map((_, idx) => idx));
      item.optionOrder = order;
      item.options = order.map((origIdx) => q.options![origIdx]);

      if (q.type === "single" && typeof q.correctIndex === "number") {
        item.correctIndex = order.indexOf(q.correctIndex);
      }
      if (q.type === "multiple" && Array.isArray(q.correctIndices)) {
        item.correctIndices = q.correctIndices
          .map((origIdx) => order.indexOf(origIdx))
          .filter((n) => n >= 0)
          .sort((a, b) => a - b);
      }
    }

    if (q.type === "matching" && Array.isArray(q.pairs)) {
      item.shuffledRightOptions = shuffleArray(q.pairs.map((p) => p.right));
    }

    if (q.type === "drag_fill") {
      const pool = [...(q.blanks ?? []), ...(q.distractors ?? [])].filter(
        Boolean
      );
      item.shuffledWordPool = shuffleArray(pool);
    }

    return item;
  });

  return shuffleArray(indexed);
}

export function getLocalQuizzes(): (QuizRecord & { syncedAt?: string })[] {
  const map = getLocalQuizzesMap();
  return Object.values(map).sort((a, b) => {
    const tA = Date.parse(a.created_at ?? a.syncedAt ?? "") || 0;
    const tB = Date.parse(b.created_at ?? b.syncedAt ?? "") || 0;
    return tB - tA;
  });
}

export function saveLocalQuizzes(quizzes: QuizRecord[]): void {
  if (typeof window === "undefined") return;
  const prevMap = getLocalQuizzesMap();
  const nextMap: Record<string, QuizRecord & { syncedAt: string }> = {};
  const now = new Date().toISOString();

  for (const quiz of quizzes) {
    nextMap[quiz.id] = {
      ...quiz,
      syncedAt: prevMap[quiz.id]?.syncedAt ?? now,
    };
  }

  localStorage.setItem(LOCAL_QUIZZES_KEY, JSON.stringify(nextMap));
}

export function deleteLocalQuizById(id: string): void {
  if (typeof window === "undefined") return;
  const map = getLocalQuizzesMap();
  if (!(id in map)) return;
  delete map[id];
  localStorage.setItem(LOCAL_QUIZZES_KEY, JSON.stringify(map));
}
