export type QuestionType =
  | "single"
  | "multiple"
  | "true_false"
  | "matching"
  | "drag_fill"
  | "essay";

export interface MatchingPair {
  left: string;
  right: string;
}

export interface QuizQuestion {
  type: QuestionType;
  question: string;
  explanation?: string;
  timeLimit?: number | null;
  options?: string[];
  correctIndex?: number;
  correctIndices?: number[];
  correctBool?: boolean;
  pairs?: MatchingPair[];
  blanks?: string[];
  distractors?: string[];
  acceptedAnswers?: string[];
  suggestionsPool?: string[];
  hint?: string;
}

export interface QuizRecord {
  id: string;
  title: string;
  description?: string;
  class_target?: string;
  time_limit: number;
  is_published: boolean;
  questions: QuizQuestion[];
  created_at?: string;
}

export interface AttemptAnswerSummary {
  questionIndex: number;
  isCorrect: boolean;
  userAnswerLabel: string;
  correctAnswerLabel: string;
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  quiz_title: string;
  student_name: string;
  student_code?: string; // Mã cá nhân do GV cấp
  school_name?: string; // Tên trường đang học
  class_name: string;
  correct_count: number;
  total_questions: number;
  score_10: number;
  duration_seconds: number;
  status: "in_progress" | "completed";
  answers_summary: AttemptAnswerSummary[];
  started_at: string;
  submitted_at?: string | null;
}

const VALID_TYPES: QuestionType[] = [
  "single",
  "multiple",
  "true_false",
  "matching",
  "drag_fill",
  "essay",
];

export function normalizeQuestion(raw: unknown): QuizQuestion {
  const q = (
    raw && typeof raw === "object" ? raw : {}
  ) as Partial<QuizQuestion>;
  const type = VALID_TYPES.includes(q.type as QuestionType)
    ? (q.type as QuestionType)
    : "single";
  const question = String(q.question ?? "");

  if (type === "multiple") {
    const options = Array.isArray(q.options)
      ? q.options.slice(0, 4)
      : ["", "", "", ""];
    while (options.length < 4) options.push("");
    const correctIndices = Array.isArray(q.correctIndices)
      ? [
          ...new Set(
            q.correctIndices.map(Number).filter((n) => n >= 0 && n <= 3)
          ),
        ].sort()
      : [0];
    return {
      type,
      question,
      explanation: q.explanation ?? "",
      options,
      correctIndices: correctIndices.length ? correctIndices : [0],
    };
  }

  if (type === "true_false") {
    return {
      type,
      question,
      explanation: q.explanation ?? "",
      correctBool: typeof q.correctBool === "boolean" ? q.correctBool : true,
    };
  }

  if (type === "matching") {
    const pairs = Array.isArray(q.pairs)
      ? q.pairs.map((p) => ({
          left: String(p?.left ?? ""),
          right: String(p?.right ?? ""),
        }))
      : [];
    while (pairs.length < 2) pairs.push({ left: "", right: "" });
    return { type, question, explanation: q.explanation ?? "", pairs };
  }

  if (type === "drag_fill") {
    const count = Math.max(1, (question.match(/___+/g) ?? []).length);
    const blanks = Array.isArray(q.blanks) ? q.blanks.map(String) : [];
    while (blanks.length < count) blanks.push("");
    return {
      type,
      question,
      explanation: q.explanation ?? "",
      blanks: blanks.slice(0, count),
      distractors: Array.isArray(q.distractors)
        ? q.distractors.map(String).filter(Boolean)
        : [],
    };
  }

  if (type === "essay") {
    const acceptedAnswers = Array.isArray(q.acceptedAnswers)
      ? q.acceptedAnswers.map(String).filter(Boolean)
      : [""];
    return {
      type,
      question,
      explanation: q.explanation ?? "",
      acceptedAnswers: acceptedAnswers.length ? acceptedAnswers : [""],
      suggestionsPool: Array.isArray(q.suggestionsPool)
        ? q.suggestionsPool.map(String).filter(Boolean)
        : [...acceptedAnswers],
      hint: String(q.hint ?? "Nhập câu trả lời..."),
    };
  }

  const options = Array.isArray(q.options)
    ? q.options.slice(0, 4)
    : ["", "", "", ""];
  while (options.length < 4) options.push("");
  return {
    type: "single",
    question,
    explanation: q.explanation ?? "",
    options,
    correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
  };
}
