'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AttemptAnswerSummary, QuizRecord } from '@/lib/quiz-types';
import { calcScore10 } from '@/lib/score-utils';
import {
  buildShuffledQuestions,
  getLocalQuizById,
  ShuffledQuizQuestion,
} from '@/lib/local-quiz-storage';
import {
  formatOptionsSpeech,
  formatQuestionSpeech,
  speakText,
  stopSpeaking,
} from '@/lib/speech';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const PROFILE_STORAGE_KEY = 'study_app_student_profile_v1';

interface SavedStudentProfile {
  studentName: string;
  studentCode: string;
  schoolName: string;
  className: string;
}

function gradeQuestion(
  q: ShuffledQuizQuestion,
  answer: unknown
): { isCorrect: boolean; correctLabel: string } {
  if (q.type === 'single') {
    const idx = q.correctIndex ?? 0;
    return {
      isCorrect: answer === idx,
      correctLabel: `${OPTION_LABELS[idx]}. ${q.options?.[idx] ?? ''}`,
    };
  }
  if (q.type === 'multiple') {
    const expected = [...(q.correctIndices ?? [])].sort().join(',');
    const actual = Array.isArray(answer) ? [...answer].sort().join(',') : '';
    return {
      isCorrect: expected === actual && actual !== '',
      correctLabel: (q.correctIndices ?? [])
        .map((i) => `${OPTION_LABELS[i]}. ${q.options?.[i] ?? ''}`)
        .join(', '),
    };
  }
  if (q.type === 'true_false') {
    return {
      isCorrect: answer === q.correctBool,
      correctLabel: q.correctBool ? 'Đúng' : 'Sai',
    };
  }
  if (q.type === 'matching') {
    const pairs = q.pairs ?? [];
    const mapVal = (answer && typeof answer === 'object' ? answer : {}) as Record<number, string>;
    const ok = pairs.every((p, idx) => (mapVal[idx] ?? '').trim() === p.right.trim());
    return {
      isCorrect: ok,
      correctLabel: pairs.map((p) => `${p.left} → ${p.right}`).join(' | '),
    };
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
  return {
    isCorrect: actual !== '' && accepted.includes(actual),
    correctLabel: (q.acceptedAnswers ?? []).join(' / '),
  };
}

function isQuestionAnswered(q: ShuffledQuizQuestion, val: unknown): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === 'boolean') return true;
  if (typeof val === 'number') return true;
  if (typeof val === 'string') return val.trim().length > 0;
  if (q.type === 'matching') {
    const pairs = q.pairs ?? [];
    if (!pairs.length) return false;
    const mapVal = (val && typeof val === 'object' ? val : {}) as Record<number, string>;
    return pairs.every((_, idx) => String(mapVal[idx] ?? '').trim().length > 0);
  }
  if (q.type === 'drag_fill') {
    const blanks = q.blanks ?? [];
    if (!blanks.length) return false;
    const arr = Array.isArray(val) ? val : [];
    return blanks.every((_, idx) => String(arr[idx] ?? '').trim().length > 0);
  }
  if (Array.isArray(val)) return val.some((item) => String(item ?? '').trim() !== '');
  if (typeof val === 'object') {
    return Object.values(val).some((v) => String(v ?? '').trim() !== '');
  }
  return false;
}

export default function QuizPracticePage() {
  const { id } = useParams<{ id: string }>();
  const [localQuiz, setLocalQuiz] = useState<QuizRecord | null>(null);
  const [missingLocal, setMissingLocal] = useState(false);

  const [studentName, setStudentName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [className, setClassName] = useState('');
  const [rememberProfile, setRememberProfile] = useState(true);

  const [started, setStarted] = useState(false);
  const [startMs, setStartMs] = useState(0);

  const [questions, setQuestions] = useState<ShuffledQuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, unknown>>({});
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [finished, setFinished] = useState(false);
  const [showConfirmComplete, setShowConfirmComplete] = useState(false);

  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState('');

  const badgeRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!id) return;

    try {
      const savedProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile) as Partial<SavedStudentProfile>;
        if (parsed.studentName) setStudentName(parsed.studentName);
        if (parsed.studentCode) setStudentCode(parsed.studentCode);
        if (parsed.schoolName) setSchoolName(parsed.schoolName);
        if (parsed.className) setClassName(parsed.className);
      }
    } catch {
      // Bỏ qua lỗi đọc hồ sơ cũ
    }

    const found = getLocalQuizById(id);
    if (!found) {
      setMissingLocal(true);
      return;
    }

    setLocalQuiz(found);
    setQuestions(buildShuffledQuestions(found.questions ?? []));

    return () => stopSpeaking();
  }, [id]);

  useEffect(() => {
    const el = badgeRefs.current[currentIndex];
    if (el) {
      el.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [currentIndex, started]);

  const resetAndShuffle = () => {
    if (!localQuiz) return;
    stopSpeaking();
    setQuestions(buildShuffledQuestions(localQuiz.questions ?? []));
    setCurrentIndex(0);
    setAnswers({});
    setChecked({});
    setFinished(false);
    setShowConfirmComplete(false);
    setSyncStatus('idle');
    setSyncMessage('');
    setStartMs(Date.now());
  };

  const handleStart = () => {
    if (!studentName.trim()) {
      alert('Vui lòng nhập họ và tên học sinh trước khi luyện tập.');
      return;
    }

    const normalizedName = studentName.trim();
    const normalizedCode = studentCode.trim().toUpperCase();
    const normalizedSchool = schoolName.trim();
    const normalizedClass = className.trim();

    setStudentName(normalizedName);
    setStudentCode(normalizedCode);
    setSchoolName(normalizedSchool);
    setClassName(normalizedClass);

    if (rememberProfile) {
      const profile: SavedStudentProfile = {
        studentName: normalizedName,
        studentCode: normalizedCode,
        schoolName: normalizedSchool,
        className: normalizedClass,
      };
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(PROFILE_STORAGE_KEY);
    }

    resetAndShuffle();
    setStarted(true);
  };

  const handleCheckCurrent = () => {
    const q = questions[currentIndex];
    if (!q) return;
    const result = gradeQuestion(q, answers[currentIndex]);
    setChecked((prev) => ({ ...prev, [currentIndex]: result.isCorrect }));
  };

  const handleComplete = () => {
    stopSpeaking();
    setShowConfirmComplete(false);
    const nextChecked: Record<number, boolean> = { ...checked };
    questions.forEach((q, idx) => {
      if (nextChecked[idx] === undefined) {
        nextChecked[idx] = gradeQuestion(q, answers[idx]).isCorrect;
      }
    });
    setChecked(nextChecked);
    setFinished(true);
  };

  const handleSyncToServer = async () => {
    if (!localQuiz || syncStatus === 'syncing' || syncStatus === 'synced') return;
    setSyncStatus('syncing');
    setSyncMessage('');

    const summaries: AttemptAnswerSummary[] = questions.map((q, idx) => {
      const graded = gradeQuestion(q, answers[idx]);
      return {
        questionIndex: q.originalIndex,
        isCorrect: graded.isCorrect,
        userAnswerLabel: JSON.stringify(answers[idx] ?? ''),
        correctAnswerLabel: graded.correctLabel,
      };
    });

    const correctCount = summaries.filter((s) => s.isCorrect).length;
    const total = questions.length;
    const score10 = calcScore10(correctCount, total);
    const durationSeconds = Math.max(1, Math.round((Date.now() - startMs) / 1000));

    const { error } = await supabase.from('quiz_attempts').insert({
      quiz_id: localQuiz.id,
      quiz_title: localQuiz.title,
      student_name: studentName.trim(),
      student_code: studentCode.trim().toUpperCase(),
      school_name: schoolName.trim(),
      class_name: className.trim(),
      correct_count: correctCount,
      total_questions: total,
      score_10: score10,
      duration_seconds: durationSeconds,
      status: 'completed',
      answers_summary: summaries,
      submitted_at: new Date().toISOString(),
    });

    if (error) {
      setSyncStatus('error');
      setSyncMessage(`Đồng bộ thất bại: ${error.message}`);
      return;
    }

    setSyncStatus('synced');
    setSyncMessage('Đã đồng bộ kết quả bài làm lên máy chủ thành công!');
  };

  if (missingLocal) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <h1 className="text-lg font-bold text-amber-900">Chưa có dữ liệu bộ đề trên máy</h1>
          <p className="mt-2 text-sm text-amber-800">
            Vui lòng quay lại trang chủ và nhấn nút <strong>Đồng bộ</strong> trước khi bắt đầu luyện tập.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
          >
            Về trang chủ
          </Link>
        </div>
      </main>
    );
  }

  if (!localQuiz) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-sm text-slate-500">
        Đang nạp dữ liệu local...
      </main>
    );
  }

  if (!started) {
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">{localQuiz.title}</h1>
          <p className="mt-1 text-xs text-slate-500">
            Nạp từ dữ liệu local • {questions.length} câu hỏi (Tự động xáo trộn câu &amp; đáp án)
          </p>

          <div className="mt-5 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Họ và tên học sinh *
              </label>
              <input
                type="text"
                placeholder="Ví dụ: Nguyễn Văn An"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Mã cá nhân (do GV cấp)
              </label>
              <input
                type="text"
                placeholder="Ví dụ: HS001 (nếu có)"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tên trường đang học
              </label>
              <input
                type="text"
                placeholder="Ví dụ: TH Lê Văn Tám"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lớp
              </label>
              <input
                type="text"
                placeholder="Ví dụ: 3A1"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 pt-1 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={rememberProfile}
                onChange={(e) => setRememberProfile(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span>Nhớ thông tin này trên trình duyệt cho lần ôn tiếp theo</span>
            </label>

            <button
              type="button"
              onClick={handleStart}
              className="mt-2 w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Bắt đầu luyện tập
            </button>

            <Link href="/" className="block text-center text-xs text-slate-500 hover:underline">
              ← Quay lại trang chủ
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const totalQuestions = questions.length;
  const unansweredIndices = questions
    .map((q, idx) => (isQuestionAnswered(q, answers[idx]) ? -1 : idx))
    .filter((idx) => idx !== -1);
  const answeredCount = totalQuestions - unansweredIndices.length;

  const correctTotal = questions.filter((q, idx) => gradeQuestion(q, answers[idx]).isCorrect).length;
  const activeQ = questions[currentIndex];
  const activeAnswer = answers[currentIndex];
  const activeChecked = checked[currentIndex];
  const activeGraded = activeQ ? gradeQuestion(activeQ, activeAnswer) : null;

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      {/* Header gọn */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">{localQuiz.title}</h1>
          <p className="text-xs text-slate-500">
            {studentName}
            {studentCode ? ` • Mã: ${studentCode}` : ''}
            {className ? ` • Lớp ${className}` : ''}
            {schoolName ? ` • ${schoolName}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={resetAndShuffle}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ↻ Làm lại bài
          </button>
          <Link
            href="/"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Trang chủ
          </Link>
        </div>
      </div>

      {/* Thanh Tab Badge từng câu hỏi (trượt ngang trái/phải trên di động) */}
      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Đã trả lời: <strong>{answeredCount}/{totalQuestions}</strong>
            <span className="ml-1.5 text-slate-400 sm:hidden">• Vuốt trái/phải</span>
          </span>
          <div className="flex flex-wrap gap-3">
            <span>● Xám: Chưa trả lời</span>
            <span className="text-blue-600">● Xanh dương: Đã trả lời</span>
            <span className="text-emerald-600">● Xanh lá: Đúng</span>
            <span className="text-rose-600">✕ Đỏ: Sai</span>
          </div>
        </div>
        <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1.5 snap-x snap-mandatory scroll-smooth sm:flex-wrap sm:overflow-visible sm:pb-0">
          {questions.map((q, idx) => {
            const isCurrent = idx === currentIndex && !finished;
            const checkState = checked[idx];
            const answered = isQuestionAnswered(q, answers[idx]);

            let badgeClass = 'bg-slate-200 text-slate-700 border-slate-300';
            if (checkState === true) {
              badgeClass = 'bg-emerald-500 text-white border-emerald-600';
            } else if (checkState === false) {
              badgeClass = 'bg-rose-500 text-white border-rose-600';
            } else if (answered) {
              badgeClass = 'bg-blue-500 text-white border-blue-600';
            }

            return (
              <button
                key={idx}
                ref={(el) => {
                  badgeRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setFinished(false);
                  setCurrentIndex(idx);
                }}
                className={`flex h-9 min-w-[2.6rem] shrink-0 snap-center items-center justify-center rounded-lg border px-2.5 text-xs font-bold transition sm:min-w-[2.4rem] sm:shrink ${badgeClass} ${
                  isCurrent ? 'ring-2 ring-indigo-500 ring-offset-1' : ''
                }`}
              >
                {idx + 1}
                {checkState === false && <span className="ml-0.5">✕</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Màn hình Tổng quan sau khi bấm Hoàn thành */}
      {finished ? (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900">Tổng quan bài làm</h2>
            <p className="mt-1 text-sm text-slate-600">
              Bạn trả lời đúng <strong className="text-emerald-600">{correctTotal}</strong> /{' '}
              <strong>{totalQuestions}</strong> câu ({calcScore10(correctTotal, totalQuestions)} điểm hệ 10)
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {studentName}
              {studentCode ? ` (${studentCode})` : ''}
              {className ? ` • Lớp ${className}` : ''}
              {schoolName ? ` • ${schoolName}` : ''}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Kết quả chỉ được lưu lên hệ thống khi bạn nhấn nút <strong>Đồng bộ về máy chủ</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={syncStatus === 'syncing' || syncStatus === 'synced'}
              onClick={handleSyncToServer}
              className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              {syncStatus === 'syncing'
                ? 'Đang đồng bộ...'
                : syncStatus === 'synced'
                ? '✓ Đã đồng bộ về máy chủ'
                : '↑ Đồng bộ về máy chủ'}
            </button>
            <button
              type="button"
              onClick={resetAndShuffle}
              className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white hover:bg-indigo-500"
            >
              ↻ Làm lại bài
            </button>
          </div>

          {syncMessage && (
            <p
              className={`text-center text-xs font-semibold ${
                syncStatus === 'synced' ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              {syncMessage}
            </p>
          )}

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {questions.map((q, idx) => {
              const g = gradeQuestion(q, answers[idx]);
              return (
                <div key={idx} className="flex items-start justify-between gap-3 p-3.5 text-sm">
                  <div>
                    <div className="font-semibold text-slate-800">
                      Câu {idx + 1}: {q.question}
                    </div>
                    {!g.isCorrect && (
                      <div className="mt-1 text-xs text-emerald-700">
                        Đáp án đúng: {g.correctLabel}
                      </div>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      g.isCorrect
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {g.isCorrect ? '✓ Đúng' : '✕ Sai'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        activeQ && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            {/* Nút đọc câu hỏi & đọc đáp án */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <span className="text-sm font-bold text-indigo-700">
                Câu {currentIndex + 1} / {totalQuestions}
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => speakText(formatQuestionSpeech(activeQ, currentIndex + 1))}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  🔊 Đọc câu hỏi
                </button>
                <button
                  type="button"
                  onClick={() => speakText(formatOptionsSpeech(activeQ))}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  🔊 Đọc đáp án
                </button>
              </div>
            </div>

            <h2 className="text-lg font-bold text-slate-900">{activeQ.question}</h2>

            {/* Khu vực chọn/nhập đáp án */}
            {activeQ.type === 'single' && (
              <div className="space-y-2.5">
                {(activeQ.options ?? []).map((opt, idx) => {
                  const picked = activeAnswer === idx;
                  const isCorrectOpt = activeChecked !== undefined && activeQ.correctIndex === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={activeChecked !== undefined}
                      onClick={() => setAnswers((p) => ({ ...p, [currentIndex]: idx }))}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition ${
                        isCorrectOpt
                          ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-900'
                          : picked
                          ? activeChecked === false
                            ? 'border-rose-500 bg-rose-50 font-semibold text-rose-900'
                            : 'border-blue-600 bg-blue-50 font-semibold text-blue-900'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-bold">
                        {OPTION_LABELS[idx]}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeQ.type === 'multiple' && (
              <div className="space-y-2.5">
                {(activeQ.options ?? []).map((opt, idx) => {
                  const arr = Array.isArray(activeAnswer) ? (activeAnswer as number[]) : [];
                  const picked = arr.includes(idx);
                  const isRight =
                    activeChecked !== undefined && (activeQ.correctIndices ?? []).includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={activeChecked !== undefined}
                      onClick={() => {
                        const next = picked ? arr.filter((i) => i !== idx) : [...arr, idx].sort();
                        setAnswers((p) => ({ ...p, [currentIndex]: next }));
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm ${
                        isRight
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                          : picked
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200'
                      }`}
                    >
                      <input type="checkbox" readOnly checked={picked} className="h-4 w-4" />
                      <span className="font-bold">{OPTION_LABELS[idx]}.</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeQ.type === 'true_false' && (
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Đúng', val: true },
                  { label: 'Sai', val: false },
                ].map((item) => (
                  <button
                    key={String(item.val)}
                    type="button"
                    disabled={activeChecked !== undefined}
                    onClick={() => setAnswers((p) => ({ ...p, [currentIndex]: item.val }))}
                    className={`rounded-xl border p-4 font-semibold ${
                      activeChecked !== undefined && activeQ.correctBool === item.val
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                        : activeAnswer === item.val
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            {activeQ.type === 'matching' && (
              <div className="space-y-2.5">
                {(activeQ.pairs ?? []).map((pair, pIdx) => {
                  const mapVal = (activeAnswer && typeof activeAnswer === 'object'
                    ? activeAnswer
                    : {}) as Record<number, string>;
                  return (
                    <div
                      key={pIdx}
                      className="grid items-center gap-3 rounded-xl border p-3 sm:grid-cols-2"
                    >
                      <span className="text-sm font-medium">{pair.left}</span>
                      <select
                        disabled={activeChecked !== undefined}
                        value={mapVal[pIdx] ?? ''}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            [currentIndex]: { ...mapVal, [pIdx]: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">-- Chọn đáp án --</option>
                        {(activeQ.shuffledRightOptions ?? []).map((r, rIdx) => (
                          <option key={rIdx} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}

            {activeQ.type === 'drag_fill' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(activeQ.blanks ?? []).map((_, bIdx) => {
                    const arr = Array.isArray(activeAnswer) ? (activeAnswer as string[]) : [];
                    return (
                      <input
                        key={bIdx}
                        disabled={activeChecked !== undefined}
                        value={arr[bIdx] ?? ''}
                        placeholder={`Ô trống ${bIdx + 1}`}
                        onChange={(e) => {
                          const next = [...arr];
                          next[bIdx] = e.target.value;
                          setAnswers((p) => ({ ...p, [currentIndex]: next }));
                        }}
                        className="min-w-[150px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    );
                  })}
                </div>
                {activeChecked === undefined && (
                  <div className="flex flex-wrap gap-2">
                    {(activeQ.shuffledWordPool ?? []).map((word, wIdx) => (
                      <button
                        key={`${word}-${wIdx}`}
                        type="button"
                        onClick={() => {
                          const arr = Array.isArray(activeAnswer)
                            ? [...(activeAnswer as string[])]
                            : Array((activeQ.blanks ?? []).length).fill('');
                          const emptyIdx = arr.findIndex((s) => !String(s ?? '').trim());
                          arr[emptyIdx === -1 ? 0 : emptyIdx] = word;
                          setAnswers((p) => ({ ...p, [currentIndex]: arr }));
                        }}
                        className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"
                      >
                        + {word}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeQ.type === 'essay' && (
              <input
                type="text"
                disabled={activeChecked !== undefined}
                value={typeof activeAnswer === 'string' ? activeAnswer : ''}
                onChange={(e) => setAnswers((p) => ({ ...p, [currentIndex]: e.target.value }))}
                placeholder={activeQ.hint ?? 'Nhập câu trả lời...'}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
              />
            )}

            {/* Phản hồi sau khi kiểm tra đáp án */}
            {activeChecked !== undefined && activeGraded && (
              <div
                className={`rounded-xl border p-3.5 text-sm font-medium ${
                  activeChecked
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {activeChecked
                  ? '✓ Chính xác!'
                  : `✕ Chưa đúng. Đáp án đúng: ${activeGraded.correctLabel}`}
                {activeQ.explanation && (
                  <p className="mt-1 text-xs text-slate-600">Giải thích: {activeQ.explanation}</p>
                )}
              </div>
            )}

            {/* Điều hướng & Kiểm tra / Hoàn thành */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => {
                    stopSpeaking();
                    setCurrentIndex((i) => Math.max(0, i - 1));
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
                >
                  ← Câu trước
                </button>
                <button
                  type="button"
                  disabled={currentIndex === totalQuestions - 1}
                  onClick={() => {
                    stopSpeaking();
                    setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1));
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
                >
                  Câu tiếp →
                </button>
              </div>

              <div className="flex gap-2">
                {activeChecked === undefined && (
                  <button
                    type="button"
                    onClick={handleCheckCurrent}
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                  >
                    Kiểm tra đáp án
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setShowConfirmComplete(true);
                  }}
                  className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  Hoàn thành
                </button>
              </div>
            </div>
          </section>
        )
      )}

      {/* Modal xác nhận hoàn thành */}
      {showConfirmComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Xác nhận hoàn thành bài làm</h3>

            <div className="mt-3 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
              Đã trả lời:{' '}
              <strong className="text-emerald-700">
                {answeredCount} / {totalQuestions}
              </strong>{' '}
              câu hỏi
            </div>

            {unansweredIndices.length > 0 ? (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5">
                <p className="text-xs font-bold text-rose-800">
                  ⚠ Còn {unansweredIndices.length} câu chưa có đáp án:
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {unansweredIndices.map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setShowConfirmComplete(false);
                        setFinished(false);
                        setCurrentIndex(idx);
                      }}
                      className="rounded-md border border-rose-300 bg-white px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      Câu {idx + 1}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-rose-700">
                  Bấm vào số câu để quay lại làm tiếp, hoặc bấm <strong>Vẫn hoàn thành</strong> để xem tổng quan.
                </p>
              </div>
            ) : (
              <p className="mt-3 text-xs font-medium text-emerald-700">
                ✓ Bạn đã trả lời đầy đủ tất cả câu hỏi.
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowConfirmComplete(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Quay lại làm tiếp
              </button>
              <button
                type="button"
                onClick={handleComplete}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                {unansweredIndices.length > 0 ? 'Vẫn hoàn thành' : 'Xác nhận hoàn thành'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}