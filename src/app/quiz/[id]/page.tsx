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
  formatQuestionSpeech,
  speakText,
  stopSpeaking,
} from '@/lib/speech';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const PROFILE_STORAGE_KEY = 'study_app_student_profile_v1';
const THEME_STORAGE_KEY = 'study_app_theme_mode_v1';
const FONT_SCALE_STORAGE_KEY = 'study_app_font_scale_v1';

type ThemeMode = 'day' | 'night';
type FontScaleMode = 'normal' | 'large' | 'xlarge';

type SpokenTarget =
  | { kind: 'question' }
  | { kind: 'option'; index: number }
  | { kind: 'pool'; index: number };

interface SpeechSegment {
  text: string;
  start: number;
  end: number;
  target?: SpokenTarget;
}

const FONT_SCALE_ORDER: FontScaleMode[] = ['normal', 'large', 'xlarge'];

const FONT_SCALE_STYLES: Record<
  FontScaleMode,
  {
    buttonLabel: string;
    questionText: string;
    optionText: string;
    inputText: string;
    chipText: string;
    feedbackText: string;
  }
> = {
  normal: {
    buttonLabel: 'A+ Chuẩn',
    questionText: 'text-lg sm:text-xl leading-relaxed',
    optionText: 'text-sm leading-snug',
    inputText: 'text-sm',
    chipText: 'text-xs sm:text-sm',
    feedbackText: 'text-sm',
  },
  large: {
    buttonLabel: 'A+ Lớn',
    questionText: 'text-xl sm:text-2xl leading-relaxed',
    optionText: 'text-base sm:text-lg leading-snug',
    inputText: 'text-base',
    chipText: 'text-sm sm:text-base',
    feedbackText: 'text-base',
  },
  xlarge: {
    buttonLabel: 'A+ Rất lớn',
    questionText: 'text-2xl sm:text-3xl leading-relaxed',
    optionText: 'text-lg sm:text-xl leading-snug',
    inputText: 'text-lg',
    chipText: 'text-base sm:text-lg',
    feedbackText: 'text-lg',
  },
};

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

function renderHighlightedText(
  text: string,
  range: { start: number; end: number } | null,
  isNight: boolean
) {
  if (!range || range.start >= text.length || range.end <= 0) {
    return text;
  }
  const start = Math.max(0, range.start);
  const end = Math.min(text.length, range.end);
  const markClass = isNight
    ? 'rounded bg-amber-400 px-1 text-slate-950 shadow-xs transition-colors duration-100'
    : 'rounded bg-amber-300 px-1 text-slate-950 shadow-xs transition-colors duration-100';

  return (
    <>
      {text.slice(0, start)}
      <mark className={markClass}>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}

function buildQuestionSpeechSegments(
  q: ShuffledQuizQuestion,
  displayIndex: number
): { script: string; segments: SpeechSegment[] } {
  const segments: SpeechSegment[] = [];
  let cursor = 0;

  const pushSeg = (text: string, target?: SpokenTarget) => {
    const start = cursor;
    const end = start + text.length;
    segments.push({ text, start, end, target });
    cursor = end;
  };

  pushSeg(`Câu ${displayIndex}: `);
  const cleanQ =
    q.type === 'drag_fill' ? q.question.replace(/___+/g, ' chỗ trống ') : q.question;
  pushSeg(cleanQ, { kind: 'question' });

  if ((q.type === 'single' || q.type === 'multiple') && q.options?.length) {
    q.options.forEach((opt, idx) => {
      pushSeg(`. Đáp án ${OPTION_LABELS[idx]}: `);
      pushSeg(opt, { kind: 'option', index: idx });
    });
  } else if (q.type === 'true_false') {
    pushSeg('. Lựa chọn Đúng hoặc Sai.');
  } else if (q.type === 'matching' && q.pairs?.length) {
    pushSeg('. Ghép nối các mục: ');
    q.pairs.forEach((p, idx) => {
      if (idx > 0) pushSeg(', ');
      pushSeg(p.left, { kind: 'option', index: idx });
    });
  } else if (q.type === 'drag_fill' && q.shuffledWordPool?.length) {
    pushSeg('. Các từ khóa gợi ý: ');
    q.shuffledWordPool.forEach((word, idx) => {
      if (idx > 0) pushSeg(', ');
      pushSeg(word, { kind: 'pool', index: idx });
    });
  }

  return { script: segments.map((s) => s.text).join(''), segments };
}

function isSameSpokenTarget(a: SpokenTarget | null, b: SpokenTarget): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === 'question') return true;
  return a.index === (b as { index: number }).index;
}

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

  const [themeMode, setThemeMode] = useState<ThemeMode>('day');
  const isNight = themeMode === 'night';

  const [fontScale, setFontScale] = useState<FontScaleMode>('normal');
  const fontCfg = FONT_SCALE_STYLES[fontScale];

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
  const [mutedQuestions, setMutedQuestions] = useState<Record<number, boolean>>({});
  const [spokenTarget, setSpokenTarget] = useState<SpokenTarget | null>(null);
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
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'night' || savedTheme === 'day') {
        setThemeMode(savedTheme);
      }

      const savedFont = localStorage.getItem(FONT_SCALE_STORAGE_KEY);
      if (savedFont === 'normal' || savedFont === 'large' || savedFont === 'xlarge') {
        setFontScale(savedFont);
      }

      const savedProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile) as Partial<SavedStudentProfile>;
        if (parsed.studentName) setStudentName(parsed.studentName);
        if (parsed.studentCode) setStudentCode(parsed.studentCode);
        if (parsed.schoolName) setSchoolName(parsed.schoolName);
        if (parsed.className) setClassName(parsed.className);
      }
    } catch {
      // Bỏ qua lỗi đọc localStorage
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

  const toggleThemeMode = () => {
    setThemeMode((prev) => {
      const next: ThemeMode = prev === 'day' ? 'night' : 'day';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Bỏ qua lỗi ghi localStorage
      }
      return next;
    });
  };

  const cycleFontScale = () => {
    setFontScale((prev) => {
      const next = FONT_SCALE_ORDER[(FONT_SCALE_ORDER.indexOf(prev) + 1) % FONT_SCALE_ORDER.length];
      try {
        localStorage.setItem(FONT_SCALE_STORAGE_KEY, next);
      } catch {
        // Bỏ qua lỗi ghi localStorage
      }
      return next;
    });
  };

  const stopAllSpeech = () => {
    stopSpeaking();
    setSpokenTarget(null);
    setSpokenRange(null);
  };

  const speakQuestionBundle = (q: ShuffledQuizQuestion, displayIndex: number) => {
    const { script, segments } = buildQuestionSpeechSegments(q, displayIndex);

    setSpokenTarget(null);
    setSpokenRange(null);

    speakText(script, {
      onWordBoundary: (charIndex, charLength) => {
        const seg = segments.find((s) => charIndex >= s.start && charIndex < s.end);
        if (!seg || !seg.target) {
          setSpokenTarget(null);
          setSpokenRange(null);
          return;
        }
        setSpokenTarget(seg.target);
        setSpokenRange({
          start: charIndex - seg.start,
          end: Math.min(seg.text.length, charIndex - seg.start + charLength),
        });
      },
      onEnd: () => {
        setSpokenTarget(null);
        setSpokenRange(null);
      },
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
    setSpokenTarget(null);
    setSpokenRange(null);
  }, [currentIndex, started]);

  useEffect(() => {
    if (!started || finished) return;
    const q = questions[currentIndex];
    if (!q || !autoReadEnabled || mutedQuestions[currentIndex]) return;

    const alreadyAnswered = isQuestionAnswered(q, answers[currentIndex]);
    if (alreadyAnswered) return;

    const key = `${sessionRunRef.current}-${currentIndex}`;
    if (lastSpokenKeyRef.current === key) return;
    lastSpokenKeyRef.current = key;

    speakQuestionBundle(q, currentIndex + 1);
  }, [started, finished, autoReadEnabled, mutedQuestions, currentIndex, questions, answers]);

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
    setMutedQuestions({});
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
      } else if (started && !finished && !mutedQuestions[currentIndex]) {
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
  const isCurrentMuted = Boolean(mutedQuestions[currentIndex]);

  const handleToggleCurrentRead = () => {
    if (!activeQ) return;
    if (!isCurrentMuted) {
      setMutedQuestions((prev) => ({ ...prev, [currentIndex]: true }));
      stopAllSpeech();
    } else {
      setMutedQuestions((prev) => ({ ...prev, [currentIndex]: false }));
      lastSpokenKeyRef.current = `${sessionRunRef.current}-${currentIndex}`;
      speakQuestionBundle(activeQ, currentIndex + 1);
    }
  };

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

  const shellBg = isNight
    ? 'min-h-screen bg-[#0B132B] text-slate-50'
    : 'min-h-screen bg-[#FFFBEB] text-slate-900';

  const cardSurface = isNight
    ? 'rounded-2xl border border-indigo-400/35 bg-[#132043] text-slate-50 shadow-lg'
    : 'rounded-2xl border-2 border-sky-200 bg-white text-slate-900 shadow-sm';

  const navBtnBase = isNight
    ? 'rounded-xl border border-indigo-400/40 bg-[#1C2E5C] px-3 py-1.5 text-xs font-bold text-slate-100 hover:bg-[#253B73]'
    : 'rounded-xl border-2 border-sky-200 bg-white px-3 py-1.5 text-xs font-bold text-sky-900 hover:bg-sky-50';

  const inputClass = isNight
    ? 'w-full rounded-xl border border-indigo-400/40 bg-[#0B132B] px-3.5 py-2.5 text-slate-50 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none'
    : 'w-full rounded-xl border-2 border-sky-200 bg-amber-50/40 px-3.5 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none';

  const poolBoxClass = isNight
    ? 'rounded-xl border border-indigo-400/35 bg-[#0F1A38] p-3.5'
    : 'rounded-xl border-2 border-amber-200 bg-amber-50/70 p-3.5';

  const speakingOptionClass = isNight
    ? 'border-amber-400 bg-amber-400/20 text-amber-100 ring-2 ring-amber-400/60'
    : 'border-amber-500 bg-amber-100/90 text-amber-950 ring-2 ring-amber-400/70';

  if (missingLocal) {
    return (
      <div className={shellBg}>
        <main className="mx-auto max-w-md px-4 py-16 text-center">
          <div
            className={`rounded-2xl border-2 p-6 ${
              isNight
                ? 'border-amber-400/50 bg-[#132043] text-amber-200'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <h1 className="text-lg font-bold">Chưa có dữ liệu bộ đề trên máy</h1>
            <Link
              href="/"
              className="mt-4 inline-block rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-500"
            >
              Về trang chủ
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!localQuiz) {
    return (
      <div className={shellBg}>
        <main className="mx-auto max-w-3xl p-8 text-sm font-medium">Đang nạp...</main>
      </div>
    );
  }

  if (!started) {
    return (
      <div className={shellBg}>
        <main className="mx-auto max-w-md px-4 py-10">
          <div className={cardSurface + ' p-6'}>
            <div className="mb-4 flex items-center justify-between gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                  isNight ? 'bg-amber-400/20 text-amber-300' : 'bg-sky-100 text-sky-800'
                }`}
              >
                ✨ Góc luyện tập
              </span>
              <button type="button" onClick={toggleThemeMode} className={navBtnBase}>
                {isNight ? '☀️ Ban ngày' : '🌙 Ban đêm'}
              </button>
            </div>

            <h1 className="text-xl font-extrabold">{localQuiz.title}</h1>
            <div className="mt-5 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold">Họ và tên *</label>
                <input
                  type="text"
                  placeholder="Nguyễn Văn An"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className={inputClass + ' text-sm'}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">Mã cá nhân</label>
                <input
                  type="text"
                  placeholder="HS001"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                  className={inputClass + ' text-sm uppercase'}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">Tên trường</label>
                <input
                  type="text"
                  placeholder="TH Lê Văn Tám"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className={inputClass + ' text-sm'}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">Lớp</label>
                <input
                  type="text"
                  placeholder="3A1"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className={inputClass + ' text-sm'}
                />
              </div>

              <label className="flex items-center gap-2 pt-1 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={rememberProfile}
                  onChange={(e) => setRememberProfile(e.target.checked)}
                  className="h-4 w-4 rounded accent-sky-600"
                />
                <span>Nhớ thông tin</span>
              </label>

              <button
                type="button"
                onClick={handleStart}
                className="mt-2 w-full rounded-xl bg-sky-600 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-sky-500"
              >
                🚀 Bắt đầu luyện tập
              </button>

              <Link
                href="/"
                className={`block text-center text-xs font-semibold hover:underline ${
                  isNight ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                ← Trang chủ
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={shellBg}>
      <main className="mx-auto max-w-4xl space-y-4 px-4 pb-24 pt-2">
        {/* Menu điều hướng dùng chung */}
        <nav
          className={`flex flex-wrap items-center justify-between gap-2 border-b py-2.5 ${
            isNight ? 'border-indigo-400/30' : 'border-amber-200'
          }`}
        >
          <Link href="/" className={navBtnBase}>
            ← Trang chủ
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleThemeMode}
              aria-pressed={isNight}
              className={navBtnBase}
            >
              {isNight ? '☀️ Ban ngày' : '🌙 Ban đêm'}
            </button>

            <button
              type="button"
              onClick={handleToggleAutoRead}
              aria-pressed={autoReadEnabled}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                autoReadEnabled
                  ? 'border-amber-400 bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : navBtnBase
              }`}
            >
              {autoReadEnabled ? '🔊 Tự đọc: Bật' : '🔇 Tự đọc: Tắt'}
            </button>

            <button
              type="button"
              onClick={cycleFontScale}
              title="Đổi cỡ chữ (Chuẩn → Lớn → Rất lớn)"
              className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                fontScale !== 'normal'
                  ? isNight
                    ? 'border-sky-400 bg-sky-500/30 text-sky-100 hover:bg-sky-500/40'
                    : 'border-sky-500 bg-sky-100 text-sky-950 hover:bg-sky-200'
                  : navBtnBase
              }`}
            >
              {fontCfg.buttonLabel}
            </button>

            <button type="button" onClick={resetAndShuffle} className={navBtnBase}>
              ↻ Làm lại bài
            </button>
          </div>
        </nav>

        {/* Thanh Badge cố định khi cuộn trang + 2 nút trượt trái/phải */}
        <div
          className={`sticky top-0 z-30 rounded-2xl border p-2.5 shadow-sm backdrop-blur ${
            isNight
              ? 'border-indigo-400/35 bg-[#132043]/95'
              : 'border-sky-200 bg-white/95'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollBadges('left')}
              aria-label="Trượt sang trái"
              className={`flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border text-base font-bold active:scale-95 sm:hidden ${
                isNight
                  ? 'border-indigo-400/40 bg-[#1C2E5C] text-slate-100'
                  : 'border-sky-200 bg-sky-50 text-sky-900'
              }`}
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

                let badgeClass = isNight
                  ? 'bg-[#1E3263] text-slate-200 border-indigo-400/35'
                  : 'bg-slate-100 text-slate-800 border-slate-300';
                if (checkState === true) {
                  badgeClass = 'bg-emerald-500 text-white border-emerald-600';
                } else if (checkState === false) {
                  badgeClass = 'bg-rose-500 text-white border-rose-600';
                } else if (answered) {
                  badgeClass = 'bg-sky-500 text-white border-sky-600';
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
                    className={`flex h-9 min-w-[2.6rem] shrink-0 snap-center items-center justify-center rounded-lg border px-2.5 text-xs font-extrabold transition sm:min-w-[2.4rem] sm:shrink ${badgeClass} ${
                      isCurrent
                        ? isNight
                          ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#132043]'
                          : 'ring-2 ring-sky-500 ring-offset-2 ring-offset-white'
                        : ''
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
              className={`flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border text-base font-bold active:scale-95 sm:hidden ${
                isNight
                  ? 'border-indigo-400/40 bg-[#1C2E5C] text-slate-100'
                  : 'border-sky-200 bg-sky-50 text-sky-900'
              }`}
            >
              ›
            </button>
          </div>
        </div>

        {/* Tổng quan sau khi hoàn thành */}
        {finished ? (
          <section className={cardSurface + ' space-y-5 p-5'}>
            <div className="text-center">
              <h2 className="text-xl font-extrabold">
                🎉 {correctTotal}/{totalQuestions} câu đúng ({calcScore10(correctTotal, totalQuestions)}{' '}
                điểm)
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={syncStatus === 'syncing' || syncStatus === 'synced'}
                onClick={handleSyncToServer}
                className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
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
                className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-sky-500"
              >
                ↻ Làm lại bài
              </button>
            </div>

            {syncMessage && (
              <p
                className={`text-center text-xs font-bold ${
                  syncStatus === 'synced'
                    ? isNight
                      ? 'text-emerald-300'
                      : 'text-emerald-700'
                    : isNight
                    ? 'text-rose-300'
                    : 'text-rose-700'
                }`}
              >
                {syncMessage}
              </p>
            )}

            <div
              className={`divide-y rounded-xl border ${
                isNight
                  ? 'divide-indigo-400/25 border-indigo-400/35'
                  : 'divide-sky-100 border-sky-200'
              }`}
            >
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
                      <span className={`${fontCfg.optionText} font-bold`}>
                        Câu {idx + 1}: {q.question}
                      </span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                            g.isCorrect
                              ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40'
                              : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/40'
                          }`}
                        >
                          {g.isCorrect ? '✓ Đúng' : '✕ Sai'}
                        </span>
                        <span className="text-xs opacity-60">{isOpen ? '▲' : '▼'}</span>
                      </div>
                    </button>

                    {isOpen && (
                      <div
                        className={`mt-2.5 space-y-1 rounded-xl p-3 ${fontCfg.feedbackText} ${
                          isNight ? 'bg-[#0B132B] text-slate-200' : 'bg-amber-50 text-slate-800'
                        }`}
                      >
                        <div>
                          <strong>Đã trả lời:</strong> {userAnsLabel}
                        </div>
                        <div className={isNight ? 'text-emerald-300' : 'text-emerald-700'}>
                          <strong>Đáp án đúng:</strong> {g.correctLabel}
                        </div>
                        {q.explanation && (
                          <div className="opacity-85">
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
            <section className={cardSurface + ' space-y-4 p-5'}>
              {/* Header câu hỏi + bật/tắt đọc riêng + Đọc lại */}
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${
                  isNight ? 'border-indigo-400/25' : 'border-amber-200'
                }`}
              >
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                    isNight ? 'bg-sky-500/25 text-sky-200' : 'bg-sky-100 text-sky-900'
                  }`}
                >
                  Câu {currentIndex + 1}/{totalQuestions}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleCurrentRead}
                    aria-pressed={isCurrentMuted}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      isCurrentMuted
                        ? isNight
                          ? 'border-rose-400/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                          : 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                        : navBtnBase
                    }`}
                  >
                    {isCurrentMuted ? '🔇 Đã tắt câu này' : '🔕 Tắt đọc câu'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMutedQuestions((prev) => ({ ...prev, [currentIndex]: false }));
                      lastSpokenKeyRef.current = `${sessionRunRef.current}-${currentIndex}`;
                      speakQuestionBundle(activeQ, currentIndex + 1);
                    }}
                    className={navBtnBase}
                  >
                    🔊 Đọc lại
                  </button>
                </div>
              </div>

              {/* Nội dung câu hỏi có highlight từ đang đọc */}
              <h2 className={`${fontCfg.questionText} font-extrabold`}>
                {renderHighlightedText(
                  activeQ.question,
                  spokenTarget?.kind === 'question' ? spokenRange : null,
                  isNight
                )}
              </h2>

              {/* 1. Single */}
              {activeQ.type === 'single' && (
                <div className="space-y-2.5">
                  {(activeQ.options ?? []).map((opt, idx) => {
                    const picked = activeAnswer === idx;
                    const isCorrectOpt = activeChecked !== undefined && activeQ.correctIndex === idx;
                    const isSpeakingOpt = isSameSpokenTarget(spokenTarget, {
                      kind: 'option',
                      index: idx,
                    });
                    const stateClass = isCorrectOpt
                      ? 'border-emerald-500 bg-emerald-500/20 font-bold'
                      : picked
                      ? activeChecked === false
                        ? 'border-rose-500 bg-rose-500/20 font-bold'
                        : 'border-sky-500 bg-sky-500/20 font-bold'
                      : isSpeakingOpt
                      ? speakingOptionClass + ' font-bold'
                      : isNight
                      ? 'border-indigo-400/30 bg-[#0F1A38] hover:border-amber-400/70'
                      : 'border-sky-200 bg-amber-50/40 hover:border-sky-400 hover:bg-sky-50/70';

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={activeChecked !== undefined}
                        onClick={() => setAnswers((p) => ({ ...p, [currentIndex]: idx }))}
                        className={`flex w-full items-center gap-3 rounded-xl border-2 p-3.5 text-left transition ${fontCfg.optionText} ${stateClass}`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                            isSpeakingOpt
                              ? 'bg-amber-400 text-slate-950'
                              : isNight
                              ? 'bg-indigo-500/30 text-amber-300'
                              : 'bg-sky-100 text-sky-900'
                          }`}
                        >
                          {OPTION_LABELS[idx]}
                        </span>
                        <span>
                          {renderHighlightedText(opt, isSpeakingOpt ? spokenRange : null, isNight)}
                        </span>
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
                    const isSpeakingOpt = isSameSpokenTarget(spokenTarget, {
                      kind: 'option',
                      index: idx,
                    });
                    const stateClass = isRight
                      ? 'border-emerald-500 bg-emerald-500/20 font-bold'
                      : picked
                      ? 'border-sky-500 bg-sky-500/20 font-bold'
                      : isSpeakingOpt
                      ? speakingOptionClass + ' font-bold'
                      : isNight
                      ? 'border-indigo-400/30 bg-[#0F1A38]'
                      : 'border-sky-200 bg-amber-50/40';

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={activeChecked !== undefined}
                        onClick={() => {
                          const next = picked ? arr.filter((i) => i !== idx) : [...arr, idx].sort();
                          setAnswers((p) => ({ ...p, [currentIndex]: next }));
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl border-2 p-3.5 text-left ${fontCfg.optionText} ${stateClass}`}
                      >
                        <input
                          type="checkbox"
                          readOnly
                          checked={picked}
                          className="h-4 w-4 accent-sky-500"
                        />
                        <span className="font-extrabold">{OPTION_LABELS[idx]}.</span>
                        <span>
                          {renderHighlightedText(opt, isSpeakingOpt ? spokenRange : null, isNight)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 3. True / False */}
              {activeQ.type === 'true_false' && (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: '✓ Đúng', val: true },
                    { label: '✕ Sai', val: false },
                  ].map((item) => (
                    <button
                      key={String(item.val)}
                      type="button"
                      disabled={activeChecked !== undefined}
                      onClick={() => setAnswers((p) => ({ ...p, [currentIndex]: item.val }))}
                      className={`rounded-xl border-2 p-4 font-extrabold ${fontCfg.optionText} ${
                        activeChecked !== undefined && activeQ.correctBool === item.val
                          ? 'border-emerald-500 bg-emerald-500/20'
                          : activeAnswer === item.val
                          ? 'border-sky-500 bg-sky-500/20'
                          : isNight
                          ? 'border-indigo-400/35 bg-[#0F1A38]'
                          : 'border-sky-200 bg-amber-50/50'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              {/* 4. Ghép nối kéo thả trực tiếp */}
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
                      const isSpeakingPair = isSameSpokenTarget(spokenTarget, {
                        kind: 'option',
                        index: pIdx,
                      });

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
                              placeMatchRight(
                                pIdx,
                                dragPayload.rightValue,
                                dragPayload.fromPairIdx
                              );
                            }
                            setDragPayload(null);
                          }}
                          onClick={() => {
                            if (selectedMatchRight && activeChecked === undefined) {
                              placeMatchRight(pIdx, selectedMatchRight);
                            }
                          }}
                          className={`grid items-center gap-3 rounded-xl border-2 p-3 transition sm:grid-cols-12 ${
                            isOver
                              ? 'border-amber-400 bg-amber-400/15 ring-2 ring-amber-300'
                              : isSpeakingPair
                              ? speakingOptionClass
                              : selectedMatchRight
                              ? 'cursor-pointer border-dashed border-sky-400'
                              : isNight
                              ? 'border-indigo-400/30 bg-[#0F1A38]'
                              : 'border-sky-200 bg-sky-50/40'
                          }`}
                        >
                          <div className={`${fontCfg.chipText} font-bold sm:col-span-5`}>
                            {renderHighlightedText(
                              pair.left,
                              isSpeakingPair ? spokenRange : null,
                              isNight
                            )}
                          </div>
                          <div className="text-center text-xs font-extrabold text-amber-400 sm:col-span-1">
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
                                className={`flex flex-1 cursor-grab items-center justify-between rounded-lg border px-3 py-2 font-bold active:cursor-grabbing ${fontCfg.chipText} ${
                                  isNight
                                    ? 'border-amber-400/60 bg-[#1C2E5C] text-amber-200'
                                    : 'border-sky-400 bg-white text-sky-950'
                                }`}
                              >
                                <span>{assigned}</span>
                                {activeChecked === undefined && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      clearMatchAt(pIdx);
                                    }}
                                    className="ml-2 rounded px-1.5 text-xs text-rose-400 hover:bg-rose-500/20"
                                    aria-label="Gỡ ghép nối"
                                  >
                                    ✕
                                  </button>
                                )}
                              </span>
                            ) : (
                              <div
                                className={`flex-1 rounded-lg border border-dashed px-3 py-2 text-center text-xs ${
                                  isNight
                                    ? 'border-indigo-400/40 bg-[#132043] text-slate-400'
                                    : 'border-sky-300 bg-white text-slate-500'
                                }`}
                              >
                                Kéo thẻ đáp án vào đây
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activeChecked === undefined && (
                    <div className={poolBoxClass}>
                      <div className="mb-2 text-xs font-bold">
                        Kho đáp án ({availableMatchRights.length} thẻ còn lại):
                      </div>
                      {availableMatchRights.length === 0 ? (
                        <p className="text-xs italic opacity-70">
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
                                className={`cursor-grab rounded-xl border px-3 py-1.5 font-bold transition active:cursor-grabbing ${fontCfg.chipText} ${
                                  isSelected
                                    ? 'border-amber-400 bg-amber-400 text-slate-950'
                                    : isNight
                                    ? 'border-indigo-400/40 bg-[#1C2E5C] text-slate-100 hover:border-amber-400'
                                    : 'border-sky-300 bg-white text-sky-950 hover:border-sky-500'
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

              {/* 5. Điền khuyết / Kéo thả trực tiếp */}
              {activeQ.type === 'drag_fill' && (
                <div className="space-y-4">
                  <div
                    className={`flex flex-wrap items-center gap-2 rounded-xl border-2 p-4 ${
                      isNight
                        ? 'border-indigo-400/35 bg-[#0F1A38]'
                        : 'border-sky-200 bg-sky-50/50'
                    }`}
                  >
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
                          className={`flex min-h-[42px] min-w-[130px] items-center justify-between gap-2 rounded-xl border-2 px-3 py-1.5 transition ${fontCfg.chipText} ${
                            isOver
                              ? 'border-amber-400 bg-amber-400/20 ring-2 ring-amber-300'
                              : val
                              ? isNight
                                ? 'border-amber-400/70 bg-[#1C2E5C] font-bold text-amber-200'
                                : 'border-sky-500 bg-white font-bold text-sky-950'
                              : selectedWord
                              ? 'cursor-pointer border-dashed border-amber-400'
                              : isNight
                              ? 'border-dashed border-indigo-400/45 bg-[#132043] text-slate-400'
                              : 'border-dashed border-sky-300 bg-white text-slate-500'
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
                              className="rounded px-1 text-xs text-rose-400 hover:bg-rose-500/20"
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
                    <div className={poolBoxClass}>
                      <div className="mb-2 text-xs font-bold">
                        Kho từ gợi ý ({availableFillWords.length} từ còn lại):
                      </div>
                      {availableFillWords.length === 0 ? (
                        <p className="text-xs italic opacity-70">
                          Tất cả từ đã được kéo vào ô trống. Bấm ✕ ở từng ô để trả về kho.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {availableFillWords.map((word, wIdx) => {
                            const isSelected = selectedWord === word;
                            const originalPoolIdx = (activeQ.shuffledWordPool ?? []).indexOf(word);
                            const isSpeakingWord =
                              originalPoolIdx >= 0 &&
                              isSameSpokenTarget(spokenTarget, {
                                kind: 'pool',
                                index: originalPoolIdx,
                              });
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
                                className={`cursor-grab rounded-xl border px-3 py-1.5 font-bold transition active:cursor-grabbing ${fontCfg.chipText} ${
                                  isSelected
                                    ? 'border-amber-400 bg-amber-400 text-slate-950'
                                    : isSpeakingWord
                                    ? speakingOptionClass
                                    : isNight
                                    ? 'border-indigo-400/40 bg-[#1C2E5C] text-amber-200 hover:border-amber-400'
                                    : 'border-sky-300 bg-white text-sky-900 hover:border-sky-500'
                                }`}
                              >
                                ⋮⋮{' '}
                                {renderHighlightedText(
                                  word,
                                  isSpeakingWord ? spokenRange : null,
                                  isNight
                                )}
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
                    className={inputClass + ' ' + fontCfg.inputText}
                  />

                  {essayOpen && activeChecked === undefined && essayDictionary.length > 0 && (
                    <ul
                      className={`absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border py-1 shadow-xl ${
                        isNight
                          ? 'border-indigo-400/40 bg-[#132043] text-slate-100'
                          : 'border-sky-200 bg-white text-slate-900'
                      }`}
                    >
                      <li className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider opacity-60">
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
                            className={`flex w-full items-center justify-between px-3.5 py-2 text-left ${fontCfg.inputText} ${
                              idx === essayActiveIdx
                                ? isNight
                                  ? 'bg-amber-400/20 font-bold text-amber-200'
                                  : 'bg-sky-100 font-bold text-sky-950'
                                : isNight
                                ? 'hover:bg-[#1C2E5C]'
                                : 'hover:bg-amber-50'
                            }`}
                          >
                            <span>{word}</span>
                            <span className="text-[11px] opacity-60">Chọn</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {activeChecked !== undefined && activeGraded && (
                <div
                  className={`rounded-xl border-2 p-3.5 font-bold ${fontCfg.feedbackText} ${
                    activeChecked
                      ? isNight
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-emerald-400 bg-emerald-50 text-emerald-900'
                      : isNight
                      ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                      : 'border-rose-400 bg-rose-50 text-rose-900'
                  }`}
                >
                  {activeChecked
                    ? '✓ Chính xác!'
                    : `✕ Chưa đúng. Đáp án đúng: ${activeGraded.correctLabel}`}
                  {activeQ.explanation && (
                    <p className="mt-1 text-xs font-medium opacity-90">
                      Giải thích: {activeQ.explanation}
                    </p>
                  )}
                </div>
              )}
            </section>
          )
        )}

        {/* Bộ 4 nút cố định dưới chân màn hình khi đang làm bài */}
        {!finished && activeQ && (
          <div
            className={`fixed inset-x-0 bottom-0 z-30 border-t px-4 py-3 shadow-lg backdrop-blur ${
              isNight
                ? 'border-indigo-400/35 bg-[#132043]/95'
                : 'border-sky-200 bg-white/95'
            }`}
          >
            <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2 sm:justify-between">
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => {
                    stopAllSpeech();
                    setCurrentIndex((i) => Math.max(0, i - 1));
                  }}
                  className={navBtnBase + ' px-4 py-2 disabled:opacity-40'}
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
                  className={navBtnBase + ' px-4 py-2 disabled:opacity-40'}
                >
                  Câu tiếp →
                </button>
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                {activeChecked === undefined && (
                  <button
                    type="button"
                    onClick={handleCheckCurrent}
                    className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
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
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                >
                  Hoàn thành
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal xác nhận hoàn thành */}
        {showConfirmComplete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4">
            <div className={cardSurface + ' w-full max-w-md p-6'}>
              <h3 className="text-lg font-extrabold">Xác nhận hoàn thành</h3>

              <div
                className={`mt-3 rounded-xl p-3 text-sm font-semibold ${
                  isNight ? 'bg-[#0B132B] text-slate-200' : 'bg-amber-50 text-slate-800'
                }`}
              >
                Đã trả lời:{' '}
                <strong className={isNight ? 'text-emerald-300' : 'text-emerald-700'}>
                  {answeredCount}/{totalQuestions}
                </strong>
              </div>

              {unansweredIndices.length > 0 ? (
                <div
                  className={`mt-3 rounded-xl border p-3 ${
                    isNight
                      ? 'border-rose-400/50 bg-rose-500/15'
                      : 'border-rose-300 bg-rose-50'
                  }`}
                >
                  <p className="text-xs font-extrabold">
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
                        className="rounded-lg border border-rose-400 bg-rose-500 px-2.5 py-1 text-xs font-extrabold text-white hover:bg-rose-400"
                      >
                        Câu {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p
                  className={`mt-3 text-xs font-bold ${
                    isNight ? 'text-emerald-300' : 'text-emerald-700'
                  }`}
                >
                  ✓ Đã trả lời đủ tất cả câu hỏi.
                </p>
              )}

              <div className="mt-5 flex justify-center gap-2.5 sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowConfirmComplete(false)}
                  className={navBtnBase + ' px-4 py-2'}
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  onClick={handleComplete}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                >
                  Hoàn thành
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}