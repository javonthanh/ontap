'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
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

type DragPayload =
  | { kind: 'drag_fill'; word: string; fromBlankIdx?: number }
  | { kind: 'matching'; rightValue: string; fromPairIdx?: number };

function formatUserAnswerLabel(q: ShuffledQuizQuestion, answer: unknown): string {
  if (answer === null || answer === undefined) return '(Chưa trả lời)';
  if (q.type === 'single') {
    const idx = typeof answer === 'number' ? answer : -1;
    if (idx < 0) return '(Chưa trả lời)';
    return `${OPTION_LABELS[idx] ?? idx + 1}. ${q.options?.[idx] ?? ''}`;
  }
  if (q.type === 'multiple') {
    const arr = Array.isArray(answer) ? (answer as number[]) : [];
    if (!arr.length) return '(Chưa trả lời)';
    return arr
      .map((idx) => `${OPTION_LABELS[idx] ?? idx + 1}. ${q.options?.[idx] ?? ''}`)
      .join(', ');
  }
  if (q.type === 'true_false') {
    if (typeof answer !== 'boolean') return '(Chưa trả lời)';
    return answer ? 'Đúng' : 'Sai';
  }
  if (q.type === 'matching') {
    const pairs = q.pairs ?? [];
    const mapVal = (answer && typeof answer === 'object' ? answer : {}) as Record<number, string>;
    return pairs.map((p, idx) => `${p.left} → ${mapVal[idx] || '(Trống)'}`).join(' | ');
  }
  if (q.type === 'drag_fill') {
    const arr = Array.isArray(answer) ? (answer as string[]) : [];
    return arr.map((s, i) => s?.trim() || `(Ô ${i + 1} trống)`).join(' | ');
  }
  const text = String(answer ?? '').trim();
  return text || '(Chưa trả lời)';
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

/** Hiển thị văn bản có tô màu từ đang đọc theo vị trí ký tự */
function renderHighlightedText(
  text: string,
  range: { start: number; end: number } | null
) {
  if (!range || range.start >= text.length || range.end <= 0) {
    return text;
  }
  const start = Math.max(0, range.start);
  const end = Math.min(text.length, range.end);
  return (
    <>
      {text.slice(0, start)}
      <mark className="rounded bg-amber-300 px-0.5 text-slate-950 transition-colors duration-100">
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}

/** Loại bỏ đúng số lần xuất hiện của các mục đã sử dụng khỏi kho */
function getRemainingPool(pool: string[], used: string[]): string[] {
  const counts = new Map<string, number>();
  for (const u of used) {
    const key = u.trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return pool.filter((item) => {
    const key = item.trim();
    const remain = counts.get(key) ?? 0;
    if (remain > 0) {
      counts.set(key, remain - 1);
      return false;
    }
    return true;
  });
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
  const [expandedReview, setExpandedReview] = useState<Record<number, boolean>>({});
  const [showConfirmComplete, setShowConfirmComplete] = useState(false);

  const [autoReadEnabled, setAutoReadEnabled] = useState(false);
  /** Vùng ký tự đang đọc trên câu hỏi (q.question) */
  const [spokenRange, setSpokenRange] = useState<{ start: number; end: number } | null>(null);

  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [selectedMatchRight, setSelectedMatchRight] = useState<string | null>(null);

  const [essayOpen, setEssayOpen] = useState(false);
  const [essayActiveIdx, setEssayActiveIdx] = useState(0);

  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState('');

  const badgeRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const badgeTrackRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenKeyRef = useRef<string>('');
  const sessionRunRef = useRef<number>(0);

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

  const stopAllSpeech = () => {
    stopSpeaking();
    setSpokenRange(null);
  };

  const speakQuestionBundle = (q: ShuffledQuizQuestion, displayIndex: number) => {
    const prefix = `Câu ${displayIndex}: `;
    const qSpeech = formatQuestionSpeech(q, displayIndex);
    const optSpeech = formatOptionsSpeech(q);
    const fullScript = `${qSpeech}. ${optSpeech}`;
    const qOffset = prefix.length;
    const qEnd = qSpeech.length;

    setSpokenRange(null);
    speakText(fullScript, {
      onWordBoundary: (charIndex, charLength) => {
        if (charIndex >= qOffset && charIndex < qEnd) {
          setSpokenRange({
            start: charIndex - qOffset,
            end: charIndex - qOffset + charLength,
          });
        } else {
          setSpokenRange(null);
        }
      },
      onEnd: () => setSpokenRange(null),
    });
  };

  useEffect(() => {
    const el = badgeRefs.current[currentIndex];
    if (el) {
      el.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
    setSelectedWord(null);
    setSelectedMatchRight(null);
    setDragPayload(null);
    setDragOverSlot(null);
    setEssayOpen(false);
    setEssayActiveIdx(0);
    setSpokenRange(null);
  }, [currentIndex, started]);

  useEffect(() => {
    if (!started || finished) return;
    const q = questions[currentIndex];
    if (!q || !autoReadEnabled) return;

    const alreadyAnswered = isQuestionAnswered(q, answers[currentIndex]);
    if (alreadyAnswered) return;

    const key = `${sessionRunRef.current}-${currentIndex}`;
    if (lastSpokenKeyRef.current === key) return;
    lastSpokenKeyRef.current = key;

    speakQuestionBundle(q, currentIndex + 1);
  }, [started, finished, autoReadEnabled, currentIndex, questions, answers]);

  const scrollBadges = (direction: 'left' | 'right') => {
    const track = badgeTrackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction === 'left' ? -180 : 180, behavior: 'smooth' });
  };

  const resetAndShuffle = () => {
    if (!localQuiz) return;
    stopAllSpeech();
    sessionRunRef.current += 1;
    lastSpokenKeyRef.current = '';
    setQuestions(buildShuffledQuestions(localQuiz.questions ?? []));
    setCurrentIndex(0);
    setAnswers({});
    setChecked({});
    setExpandedReview({});
    setFinished(false);
    setShowConfirmComplete(false);
    setSyncStatus('idle');
    setSyncMessage('');
    setStartMs(Date.now());
  };

  const handleToggleAutoRead = () => {
    setAutoReadEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stopAllSpeech();
      } else if (started && !finished) {
        const q = questions[currentIndex];
        if (q && !isQuestionAnswered(q, answers[currentIndex])) {
          lastSpokenKeyRef.current = `${sessionRunRef.current}-${currentIndex}`;
          speakQuestionBundle(q, currentIndex + 1);
        }
      }
      return next;
    });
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
    stopAllSpeech();
    setShowConfirmComplete(false);
    const nextChecked: Record<number, boolean> = { ...checked };
    questions.forEach((q, idx) => {
      if (nextChecked[idx] === undefined) {
        nextChecked[idx] = gradeQuestion(q, answers[idx]).isCorrect;
      }
    });
    setChecked(nextChecked);
    setExpandedReview({});
    setFinished(true);
  };

  const toggleReviewItem = (idx: number) => {
    setExpandedReview((prev) => ({ ...prev, [idx]: !prev[idx] }));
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
        userAnswerLabel: formatUserAnswerLabel(q, answers[idx]),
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

  // Các đáp án còn lại trong kho (đáp án đã kéo lên sẽ không còn dưới kho)
  const availableMatchRights = useMemo(() => {
    if (!activeQ || activeQ.type !== 'matching') return [];
    const pool = activeQ.shuffledRightOptions ?? [];
    const mapVal = (activeAnswer && typeof activeAnswer === 'object'
      ? activeAnswer
      : {}) as Record<number, string>;
    const used = Object.values(mapVal).filter(Boolean);
    return getRemainingPool(pool, used);
  }, [activeQ, activeAnswer]);

  const availableFillWords = useMemo(() => {
    if (!activeQ || activeQ.type !== 'drag_fill') return [];
    const pool = activeQ.shuffledWordPool ?? [];
    const used = Array.isArray(activeAnswer) ? (activeAnswer as string[]).filter(Boolean) : [];
    return getRemainingPool(pool, used);
  }, [activeQ, activeAnswer]);

  const essayDictionary = useMemo(() => {
    if (!activeQ || activeQ.type !== 'essay') return [];
    const pool = [...(activeQ.suggestionsPool ?? []), ...(activeQ.acceptedAnswers ?? [])];
    const unique = Array.from(new Set(pool.map((s) => s.trim()).filter(Boolean)));
    const query = (typeof activeAnswer === 'string' ? activeAnswer : '').trim().toLowerCase();
    if (!query) return unique.slice(0, 8);
    const starts = unique.filter((w) => w.toLowerCase().startsWith(query));
    const includes = unique.filter(
      (w) => !w.toLowerCase().startsWith(query) && w.toLowerCase().includes(query)
    );
    return [...starts, ...includes].slice(0, 8);
  }, [activeQ, activeAnswer]);

  const placeWordInBlank = (blankIdx: number, word: string, fromBlankIdx?: number) => {
    if (!activeQ || activeChecked !== undefined) return;
    const blankCount = (activeQ.blanks ?? []).length;
    const currentArr = Array.from({ length: blankCount }, (_, i) => {
      const arr = Array.isArray(activeAnswer) ? (activeAnswer as string[]) : [];
      return String(arr[i] ?? '');
    });

    if (fromBlankIdx !== undefined && fromBlankIdx !== blankIdx) {
      const targetPrev = currentArr[blankIdx];
      currentArr[blankIdx] = word;
      currentArr[fromBlankIdx] = targetPrev;
    } else {
      currentArr[blankIdx] = word;
    }

    setAnswers((prev) => ({ ...prev, [currentIndex]: currentArr }));
    setSelectedWord(null);
  };

  const clearBlankAt = (blankIdx: number) => {
    if (!activeQ || activeChecked !== undefined) return;
    const blankCount = (activeQ.blanks ?? []).length;
    const currentArr = Array.from({ length: blankCount }, (_, i) => {
      const arr = Array.isArray(activeAnswer) ? (activeAnswer as string[]) : [];
      return String(arr[i] ?? '');
    });
    currentArr[blankIdx] = '';
    setAnswers((prev) => ({ ...prev, [currentIndex]: currentArr }));
  };

  const placeMatchRight = (pairIdx: number, rightValue: string, fromPairIdx?: number) => {
    if (!activeQ || activeChecked !== undefined) return;
    const currentMap = {
      ...((activeAnswer && typeof activeAnswer === 'object' ? activeAnswer : {}) as Record<
        number,
        string
      >),
    };

    if (fromPairIdx !== undefined && fromPairIdx !== pairIdx) {
      const prevTarget = currentMap[pairIdx] ?? '';
      currentMap[pairIdx] = rightValue;
      if (prevTarget) {
        currentMap[fromPairIdx] = prevTarget;
      } else {
        delete currentMap[fromPairIdx];
      }
    } else {
      currentMap[pairIdx] = rightValue;
    }

    setAnswers((prev) => ({ ...prev, [currentIndex]: currentMap }));
    setSelectedMatchRight(null);
  };

  const clearMatchAt = (pairIdx: number) => {
    if (!activeQ || activeChecked !== undefined) return;
    const currentMap = {
      ...((activeAnswer && typeof activeAnswer === 'object' ? activeAnswer : {}) as Record<
        number,
        string
      >),
    };
    delete currentMap[pairIdx];
    setAnswers((prev) => ({ ...prev, [currentIndex]: currentMap }));
  };

  if (missingLocal) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <h1 className="text-lg font-bold text-amber-900">Chưa có dữ liệu bộ đề trên máy</h1>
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
    return <main className="mx-auto max-w-3xl p-8 text-sm text-slate-500">Đang nạp...</main>;
  }

  if (!started) {
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">{localQuiz.title}</h1>
          <div className="mt-5 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Họ và tên *
              </label>
              <input
                type="text"
                placeholder="Nguyễn Văn An"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Mã cá nhân</label>
              <input
                type="text"
                placeholder="HS001"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tên trường</label>
              <input
                type="text"
                placeholder="TH Lê Văn Tám"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Lớp</label>
              <input
                type="text"
                placeholder="3A1"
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
              <span>Nhớ thông tin</span>
            </label>

            <button
              type="button"
              onClick={handleStart}
              className="mt-2 w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Bắt đầu luyện tập
            </button>

            <Link href="/" className="block text-center text-xs text-slate-500 hover:underline">
              ← Trang chủ
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 pb-24 pt-2">
      {/* Menu điều hướng dùng chung */}
      <nav className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 py-2">
        <Link
          href="/"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Trang chủ
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleAutoRead}
            aria-pressed={autoReadEnabled}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              autoReadEnabled
                ? 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-500'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {autoReadEnabled ? '🔊 Tự đọc: Bật' : '🔇 Tự đọc: Tắt'}
          </button>

          <button
            type="button"
            onClick={resetAndShuffle}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ↻ Làm lại bài
          </button>
        </div>
      </nav>

      {/* Thanh Badge cố định khi cuộn trang + 2 nút trượt trái/phải */}
      <div className="sticky top-0 z-30 rounded-xl border border-slate-200 bg-white/95 p-2.5 shadow-sm backdrop-blur">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollBadges('left')}
            aria-label="Trượt sang trái"
            className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-base font-bold text-slate-700 hover:bg-slate-100 active:scale-95 sm:hidden"
          >
            ‹
          </button>

          <div
            ref={badgeTrackRef}
            className="flex min-w-0 flex-1 flex-nowrap gap-2 overflow-x-auto pb-1 snap-x snap-mandatory scroll-smooth sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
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
                    stopAllSpeech();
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

          <button
            type="button"
            onClick={() => scrollBadges('right')}
            aria-label="Trượt sang phải"
            className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-base font-bold text-slate-700 hover:bg-slate-100 active:scale-95 sm:hidden"
          >
            ›
          </button>
        </div>
      </div>

      {/* Tổng quan sau khi hoàn thành */}
      {finished ? (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-center">
            <h2 className="text-xl font-bold text-slate-900">
              {correctTotal}/{totalQuestions} câu đúng ({calcScore10(correctTotal, totalQuestions)} điểm)
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={syncStatus === 'syncing' || syncStatus === 'synced'}
              onClick={handleSyncToServer}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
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
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-500"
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
              const isOpen = Boolean(expandedReview[idx]);
              const userAnsLabel = formatUserAnswerLabel(q, answers[idx]);

              return (
                <div key={idx} className="p-3.5">
                  <button
                    type="button"
                    onClick={() => toggleReviewItem(idx)}
                    className="flex w-full items-center justify-between gap-3 text-left"
                  >
                    <span className="text-sm font-semibold text-slate-800">
                      Câu {idx + 1}: {q.question}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          g.isCorrect
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {g.isCorrect ? '✓ Đúng' : '✕ Sai'}
                      </span>
                      <span className="text-xs text-slate-400">{isOpen ? '▲' : '▼'}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mt-2.5 space-y-1 rounded-lg bg-slate-50 p-3 text-xs">
                      <div className="text-slate-700">
                        <strong>Đã trả lời:</strong> {userAnsLabel}
                      </div>
                      <div className="text-emerald-700">
                        <strong>Đáp án đúng:</strong> {g.correctLabel}
                      </div>
                      {q.explanation && (
                        <div className="text-slate-600">
                          <strong>Giải thích:</strong> {q.explanation}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        activeQ && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {/* Header câu hỏi + nút Đọc lại */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <span className="text-sm font-bold text-indigo-700">
                Câu {currentIndex + 1}/{totalQuestions}
              </span>
              <button
                type="button"
                onClick={() => speakQuestionBundle(activeQ, currentIndex + 1)}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                🔊 Đọc lại
              </button>
            </div>

            {/* Nội dung câu hỏi có highlight từ đang đọc */}
            <h2 className="text-lg font-bold leading-relaxed text-slate-900">
              {renderHighlightedText(activeQ.question, spokenRange)}
            </h2>

            {/* 1. Single */}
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

            {/* 2. Multiple */}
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

            {/* 3. True / False */}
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

            {/* 4. Ghép nối kéo thả trực tiếp (ẩn đáp án đã kéo khỏi kho) */}
            {activeQ.type === 'matching' && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  {(activeQ.pairs ?? []).map((pair, pIdx) => {
                    const mapVal = (activeAnswer && typeof activeAnswer === 'object'
                      ? activeAnswer
                      : {}) as Record<number, string>;
                    const assigned = mapVal[pIdx] ?? '';
                    const slotKey = `match-${pIdx}`;
                    const isOver = dragOverSlot === slotKey;

                    return (
                      <div
                        key={pIdx}
                        onDragOver={(e) => {
                          if (activeChecked !== undefined) return;
                          e.preventDefault();
                          setDragOverSlot(slotKey);
                        }}
                        onDragLeave={() => {
                          if (dragOverSlot === slotKey) setDragOverSlot(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverSlot(null);
                          if (dragPayload?.kind === 'matching' && dragPayload.rightValue) {
                            placeMatchRight(pIdx, dragPayload.rightValue, dragPayload.fromPairIdx);
                          }
                          setDragPayload(null);
                        }}
                        onClick={() => {
                          if (selectedMatchRight && activeChecked === undefined) {
                            placeMatchRight(pIdx, selectedMatchRight);
                          }
                        }}
                        className={`grid items-center gap-3 rounded-xl border p-3 transition sm:grid-cols-12 ${
                          isOver
                            ? 'border-indigo-500 bg-indigo-50/80 ring-2 ring-indigo-300'
                            : selectedMatchRight
                            ? 'cursor-pointer border-dashed border-indigo-400 bg-indigo-50/30'
                            : 'border-slate-200 bg-slate-50/40'
                        }`}
                      >
                        <div className="text-sm font-semibold text-slate-800 sm:col-span-5">
                          {pair.left}
                        </div>
                        <div className="text-center text-xs font-bold text-slate-400 sm:col-span-1">
                          →
                        </div>
                        <div className="flex items-center justify-between gap-2 sm:col-span-6">
                          {assigned ? (
                            <span
                              draggable={activeChecked === undefined}
                              onDragStart={(e) => {
                                e.dataTransfer.effectAllowed = 'move';
                                setDragPayload({
                                  kind: 'matching',
                                  rightValue: assigned,
                                  fromPairIdx: pIdx,
                                });
                              }}
                              onDragEnd={() => {
                                setDragPayload(null);
                                setDragOverSlot(null);
                              }}
                              className="flex flex-1 cursor-grab items-center justify-between rounded-lg border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-900 shadow-xs active:cursor-grabbing"
                            >
                              <span>{assigned}</span>
                              {activeChecked === undefined && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    clearMatchAt(pIdx);
                                  }}
                                  className="ml-2 rounded px-1.5 text-xs text-rose-600 hover:bg-rose-50"
                                  aria-label="Gỡ ghép nối"
                                >
                                  ✕
                                </button>
                              )}
                            </span>
                          ) : (
                            <div className="flex-1 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-center text-xs text-slate-400">
                              Kéo thẻ đáp án vào đây
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {activeChecked === undefined && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="mb-2 text-xs font-semibold text-slate-600">
                      Kho đáp án ({availableMatchRights.length} thẻ còn lại):
                    </div>
                    {availableMatchRights.length === 0 ? (
                      <p className="text-xs italic text-slate-400">
                        Tất cả đáp án đã được kéo vào cặp ghép. Bấm ✕ ở từng dòng để gỡ về kho.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {availableMatchRights.map((rightVal, rIdx) => {
                          const isSelected = selectedMatchRight === rightVal;
                          return (
                            <button
                              key={`${rightVal}-${rIdx}`}
                              type="button"
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.effectAllowed = 'move';
                                setDragPayload({ kind: 'matching', rightValue: rightVal });
                              }}
                              onDragEnd={() => {
                                setDragPayload(null);
                                setDragOverSlot(null);
                              }}
                              onClick={() =>
                                setSelectedMatchRight((cur) => (cur === rightVal ? null : rightVal))
                              }
                              className={`cursor-grab rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-xs transition active:cursor-grabbing ${
                                isSelected
                                  ? 'border-indigo-600 bg-indigo-600 text-white'
                                  : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-400'
                              }`}
                            >
                              ⋮⋮ {rightVal}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 5. Điền khuyết / Kéo thả trực tiếp (ẩn từ đã kéo khỏi kho) */}
            {activeQ.type === 'drag_fill' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  {(activeQ.blanks ?? []).map((_, bIdx) => {
                    const arr = Array.isArray(activeAnswer) ? (activeAnswer as string[]) : [];
                    const val = String(arr[bIdx] ?? '');
                    const slotKey = `blank-${bIdx}`;
                    const isOver = dragOverSlot === slotKey;

                    return (
                      <div
                        key={bIdx}
                        onDragOver={(e) => {
                          if (activeChecked !== undefined) return;
                          e.preventDefault();
                          setDragOverSlot(slotKey);
                        }}
                        onDragLeave={() => {
                          if (dragOverSlot === slotKey) setDragOverSlot(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverSlot(null);
                          if (dragPayload?.kind === 'drag_fill' && dragPayload.word) {
                            placeWordInBlank(bIdx, dragPayload.word, dragPayload.fromBlankIdx);
                          }
                          setDragPayload(null);
                        }}
                        onClick={() => {
                          if (selectedWord && activeChecked === undefined) {
                            placeWordInBlank(bIdx, selectedWord);
                          }
                        }}
                        className={`flex min-h-[42px] min-w-[130px] items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-sm transition ${
                          isOver
                            ? 'border-indigo-500 bg-indigo-100 ring-2 ring-indigo-300'
                            : val
                            ? 'border-indigo-400 bg-white font-semibold text-indigo-900'
                            : selectedWord
                            ? 'cursor-pointer border-dashed border-indigo-400 bg-indigo-50/60 text-indigo-600'
                            : 'border-dashed border-slate-300 bg-white text-slate-400'
                        }`}
                      >
                        {val ? (
                          <span
                            draggable={activeChecked === undefined}
                            onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = 'move';
                              setDragPayload({
                                kind: 'drag_fill',
                                word: val,
                                fromBlankIdx: bIdx,
                              });
                            }}
                            onDragEnd={() => {
                              setDragPayload(null);
                              setDragOverSlot(null);
                            }}
                            className="cursor-grab active:cursor-grabbing"
                          >
                            {val}
                          </span>
                        ) : (
                          <span className="text-xs">Ô {bIdx + 1}</span>
                        )}
                        {val && activeChecked === undefined && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              clearBlankAt(bIdx);
                            }}
                            className="rounded px-1 text-xs text-rose-600 hover:bg-rose-50"
                            aria-label="Xóa từ khỏi ô"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {activeChecked === undefined && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="mb-2 text-xs font-semibold text-slate-600">
                      Kho từ gợi ý ({availableFillWords.length} từ còn lại):
                    </div>
                    {availableFillWords.length === 0 ? (
                      <p className="text-xs italic text-slate-400">
                        Tất cả từ đã được kéo vào ô trống. Bấm ✕ ở từng ô để trả về kho.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {availableFillWords.map((word, wIdx) => {
                          const isSelected = selectedWord === word;
                          return (
                            <button
                              key={`${word}-${wIdx}`}
                              type="button"
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.effectAllowed = 'move';
                                setDragPayload({ kind: 'drag_fill', word });
                              }}
                              onDragEnd={() => {
                                setDragPayload(null);
                                setDragOverSlot(null);
                              }}
                              onClick={() => setSelectedWord((cur) => (cur === word ? null : word))}
                              className={`cursor-grab rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-xs transition active:cursor-grabbing ${
                                isSelected
                                  ? 'border-indigo-600 bg-indigo-600 text-white'
                                  : 'border-indigo-200 bg-white text-indigo-800 hover:border-indigo-400'
                              }`}
                            >
                              ⋮⋮ {word}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 6. Tự luận có gợi ý kiểu từ điển */}
            {activeQ.type === 'essay' && (
              <div className="relative">
                <input
                  type="text"
                  disabled={activeChecked !== undefined}
                  value={typeof activeAnswer === 'string' ? activeAnswer : ''}
                  onFocus={() => setEssayOpen(true)}
                  onBlur={() => setTimeout(() => setEssayOpen(false), 150)}
                  onChange={(e) => {
                    setAnswers((p) => ({ ...p, [currentIndex]: e.target.value }));
                    setEssayOpen(true);
                    setEssayActiveIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (!essayOpen || essayDictionary.length === 0) return;
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setEssayActiveIdx((i) => (i + 1) % essayDictionary.length);
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setEssayActiveIdx(
                        (i) => (i - 1 + essayDictionary.length) % essayDictionary.length
                      );
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const picked = essayDictionary[essayActiveIdx];
                      if (picked) {
                        setAnswers((p) => ({ ...p, [currentIndex]: picked }));
                        setEssayOpen(false);
                      }
                    } else if (e.key === 'Escape') {
                      setEssayOpen(false);
                    }
                  }}
                  placeholder={activeQ.hint ?? 'Gõ câu trả lời (có gợi ý từ điển)...'}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none"
                />

                {essayOpen && activeChecked === undefined && essayDictionary.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                    <li className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Gợi ý từ điển
                    </li>
                    {essayDictionary.map((word, idx) => (
                      <li key={word}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setAnswers((p) => ({ ...p, [currentIndex]: word }));
                            setEssayOpen(false);
                          }}
                          className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-sm ${
                            idx === essayActiveIdx
                              ? 'bg-indigo-50 font-semibold text-indigo-800'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{word}</span>
                          <span className="text-[11px] text-slate-400">Chọn</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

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
          </section>
        )
      )}

      {/* Bộ 4 nút cố định dưới chân màn hình khi đang làm bài */}
      {!finished && activeQ && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2 sm:justify-between">
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => {
                  stopAllSpeech();
                  setCurrentIndex((i) => Math.max(0, i - 1));
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
              >
                ← Câu trước
              </button>
              <button
                type="button"
                disabled={currentIndex === totalQuestions - 1}
                onClick={() => {
                  stopAllSpeech();
                  setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1));
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
              >
                Câu tiếp →
              </button>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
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
                  stopAllSpeech();
                  setShowConfirmComplete(true);
                }}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Hoàn thành
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal xác nhận hoàn thành */}
      {showConfirmComplete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Xác nhận hoàn thành</h3>

            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              Đã trả lời:{' '}
              <strong className="text-emerald-700">
                {answeredCount}/{totalQuestions}
              </strong>
            </div>

            {unansweredIndices.length > 0 ? (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
                <p className="text-xs font-bold text-rose-800">
                  Còn {unansweredIndices.length} câu chưa trả lời:
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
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
              </div>
            ) : (
              <p className="mt-3 text-xs font-medium text-emerald-700">
                ✓ Đã trả lời đủ tất cả câu hỏi.
              </p>
            )}

            <div className="mt-5 flex justify-center gap-2.5 sm:justify-end">
              <button
                type="button"
                onClick={() => setShowConfirmComplete(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={handleComplete}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Hoàn thành
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}