'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AttemptAnswerSummary, normalizeQuestion, QuizQuestion, QuizRecord } from '@/lib/quiz-types';
import { calcScore10 } from '@/lib/score-utils';
import { QuestionRenderer } from '@/components/quiz/QuestionRenderer';

function gradeQuestion(q: QuizQuestion, answer: unknown): { isCorrect: boolean; correctLabel: string } {
  if (q.type === 'single') {
    const idx = q.correctIndex ?? 0;
    return { isCorrect: answer === idx, correctLabel: q.options?.[idx] ?? '' };
  }
  if (q.type === 'multiple') {
    const expected = [...(q.correctIndices ?? [])].sort().join(',');
    const actual = Array.isArray(answer) ? [...answer].sort().join(',') : '';
    return {
      isCorrect: expected === actual,
      correctLabel: (q.correctIndices ?? []).map((i) => q.options?.[i]).join(', '),
    };
  }
  if (q.type === 'true_false') {
    return { isCorrect: answer === q.correctBool, correctLabel: q.correctBool ? 'Đúng' : 'Sai' };
  }
  if (q.type === 'matching') {
    const pairs = q.pairs ?? [];
    const mapVal = (answer && typeof answer === 'object' ? answer : {}) as Record<number, string>;
    const ok = pairs.every((p, idx) => (mapVal[idx] ?? '').trim() === p.right.trim());
    return { isCorrect: ok, correctLabel: pairs.map((p) => `${p.left} → ${p.right}`).join(' | ') };
  }
  if (q.type === 'drag_fill') {
    const blanks = q.blanks ?? [];
    const arr = Array.isArray(answer) ? (answer as string[]) : [];
    const ok = blanks.every(
      (b, idx) => (arr[idx] ?? '').trim().toLowerCase() === b.trim().toLowerCase()
    );
    return { isCorrect: ok, correctLabel: blanks.join(' | ') };
  }
  const accepted = (q.acceptedAnswers ?? []).map((a) => a.trim().toLowerCase());
  const actual = typeof answer === 'string' ? answer.trim().toLowerCase() : '';
  return { isCorrect: accepted.includes(actual), correctLabel: (q.acceptedAnswers ?? []).join(' / ') };
}

export default function QuizAttemptPage() {
  const { id } = useParams<{ id: string }>();
  const [quiz, setQuiz] = useState<QuizRecord | null>(null);
  const [studentName, setStudentName] = useState('');
  const [className, setClassName] = useState('');
  const [started, setStarted] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [startMs, setStartMs] = useState(0);
  const [answers, setAnswers] = useState<Record<number, unknown>>({});
  const [submitted, setSubmitted] = useState<{
    correct: number;
    total: number;
    score10: number;
    summaries: AttemptAnswerSummary[];
  } | null>(null);

  const questions = useMemo(
    () => (quiz?.questions ?? []).map(normalizeQuestion),
    [quiz]
  );

  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data } = await supabase.from('quizzes').select('*').eq('id', id).single();
      if (data) setQuiz(data as QuizRecord);
    })();
    const draftKey = `draft_quiz_${id}`;
    const saved = localStorage.getItem(draftKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.studentName) setStudentName(parsed.studentName);
        if (parsed.className) setClassName(parsed.className);
        if (parsed.answers) setAnswers(parsed.answers);
      } catch {}
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    localStorage.setItem(
      `draft_quiz_${id}`,
      JSON.stringify({ studentName, className, answers })
    );
  }, [id, studentName, className, answers]);

  const handleStart = async () => {
    if (!quiz || !studentName.trim()) return;
    const now = Date.now();
    setStartMs(now);
    setStarted(true);

    const { data } = await supabase
      .from('quiz_attempts')
      .insert({
        quiz_id: quiz.id,
        quiz_title: quiz.title,
        student_name: studentName.trim(),
        class_name: className.trim(),
        correct_count: 0,
        total_questions: questions.length,
        score_10: 0,
        duration_seconds: 0,
        status: 'in_progress',
      })
      .select('id')
      .single();

    if (data?.id) setAttemptId(data.id);
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    const summaries: AttemptAnswerSummary[] = questions.map((q, idx) => {
      const graded = gradeQuestion(q, answers[idx]);
      return {
        questionIndex: idx,
        isCorrect: graded.isCorrect,
        userAnswerLabel: JSON.stringify(answers[idx] ?? ''),
        correctAnswerLabel: graded.correctLabel,
      };
    });

    const correct = summaries.filter((s) => s.isCorrect).length;
    const total = questions.length;
    const score10 = calcScore10(correct, total);
    const durationSeconds = Math.max(1, Math.round((Date.now() - startMs) / 1000));

    if (attemptId) {
      await supabase
        .from('quiz_attempts')
        .update({
          correct_count: correct,
          total_questions: total,
          score_10: score10,
          duration_seconds: durationSeconds,
          status: 'completed',
          answers_summary: summaries,
          submitted_at: new Date().toISOString(),
        })
        .eq('id', attemptId);
    }

    localStorage.removeItem(`draft_quiz_${quiz.id}`);
    setSubmitted({ correct, total, score10, summaries });
  };

  if (!quiz) return <main className="mx-auto max-w-3xl p-8 text-sm text-slate-500">Đang tải đề...</main>;

  if (!started) {
    return (
      <main className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">{quiz.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{questions.length} câu hỏi</p>
          <div className="mt-5 space-y-3">
            <input
              type="text"
              placeholder="Họ và tên học sinh *"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              placeholder="Lớp (ví dụ: 3A1)"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={handleStart}
              className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Vào làm bài
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{quiz.title}</h1>
          <p className="text-xs text-slate-500">
            {studentName} {className ? `• ${className}` : ''}
          </p>
        </div>
        <Link href="/" className="text-sm text-indigo-600 hover:underline">
          Trang chủ
        </Link>
      </div>

      {submitted && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="text-lg font-bold text-emerald-900">
            Điểm: {submitted.score10} / 10 ({submitted.correct}/{submitted.total} câu đúng)
          </div>
          {submitted.summaries.some((s) => !s.isCorrect) && (
            <button
              type="button"
              onClick={() => {
                const wrongIndices = submitted.summaries
                  .filter((s) => !s.isCorrect)
                  .map((s) => s.questionIndex);
                const filtered = wrongIndices.map((i) => questions[i]);
                setQuiz({ ...quiz, questions: filtered });
                setAnswers({});
                setSubmitted(null);
                setStartMs(Date.now());
              }}
              className="mt-3 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
            >
              Ôn lại các câu sai
            </button>
          )}
        </div>
      )}

      <div className="space-y-5">
        {questions.map((q, idx) => (
          <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="mb-3 font-semibold text-slate-900">
              Câu {idx + 1}: {q.question}
            </p>
            <QuestionRenderer
              question={q}
              index={idx}
              value={answers[idx]}
              onChange={(val) => setAnswers((prev) => ({ ...prev, [idx]: val }))}
              showAnswer={Boolean(submitted)}
            />
            {submitted && q.explanation && (
              <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                Giải thích: {q.explanation}
              </p>
            )}
          </div>
        ))}
      </div>

      {!submitted && (
        <button
          type="button"
          onClick={handleSubmit}
          className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Nộp bài ôn tập
        </button>
      )}
    </main>
  );
}