'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AttemptAnswerSummary, QuizAttempt, QuizRecord } from '@/lib/quiz-types';
import { calcScore10 } from '@/lib/score-utils';
import { AdminAccountButtons } from '@/components/admin/AdminAccountButtons';
interface ScoreBucket {
  label: string;
  min: number;
  max: number;
  count: number;
}

interface QuestionStat {
  questionIndex: number;
  questionText: string;
  correctCount: number;
  totalCount: number;
  rate: number;
}

function getAttemptScore10(attempt: QuizAttempt): number {
  const rawScore = (attempt as QuizAttempt & { score_10?: number | null }).score_10;
  if (typeof rawScore === 'number' && Number.isFinite(rawScore)) {
    return rawScore;
  }
  return calcScore10(attempt.correct_count ?? 0, attempt.total_questions ?? 0);
}

function parseAnswerSummaries(attempt: QuizAttempt): AttemptAnswerSummary[] {
  const raw = (attempt as QuizAttempt & { answers_summary?: unknown }).answers_summary;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is AttemptAnswerSummary => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      questionIndex: typeof item.questionIndex === 'number' ? item.questionIndex : idx,
      isCorrect: Boolean(item.isCorrect),
      userAnswerLabel: String(item.userAnswerLabel ?? '(Chưa trả lời)'),
      correctAnswerLabel: String(item.correctAnswerLabel ?? ''),
    }))
    .sort((a, b) => a.questionIndex - b.questionIndex);
}

function generateConfirmCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export default function AdminAnalyticsPage() {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // State xác nhận xóa kết quả học sinh bằng mã
  const [deleteTarget, setDeleteTarget] = useState<QuizAttempt | null>(null);
  const [confirmCode, setConfirmCode] = useState('');
  const [inputCode, setInputCode] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        router.replace('/admin/login');
        return;
      }

      const [{ data: qData }, { data: aData }] = await Promise.all([
        supabase.from('quizzes').select('*').order('created_at', { ascending: false }),
        supabase
          .from('quiz_attempts')
          .select('*')
          .order('submitted_at', { ascending: false }),
      ]);

      const quizRows = (qData as QuizRecord[]) ?? [];
      const attemptRows = (aData as QuizAttempt[]) ?? [];
      setQuizzes(quizRows);
      setAttempts(attemptRows);
      if (attemptRows.length > 0) {
        setSelectedAttemptId(attemptRows[0].id);
      }
      setLoading(false);
    })();
  }, [router]);

  const quizMap = useMemo(() => {
    const map: Record<string, QuizRecord> = {};
    for (const q of quizzes) map[q.id] = q;
    return map;
  }, [quizzes]);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    for (const a of attempts) {
      const cls = (a.class_name ?? '').trim();
      if (cls) set.add(cls);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [attempts]);

  const filteredAttempts = useMemo(() => {
    return attempts.filter((a) => {
      if (selectedQuizId !== 'all' && a.quiz_id !== selectedQuizId) return false;
      if (selectedClass !== 'all' && (a.class_name ?? '').trim() !== selectedClass) return false;
      return true;
    });
  }, [attempts, selectedQuizId, selectedClass]);

  const activeAttempt = useMemo(() => {
    if (!filteredAttempts.length) return null;
    return filteredAttempts.find((a) => a.id === selectedAttemptId) ?? filteredAttempts[0];
  }, [filteredAttempts, selectedAttemptId]);

  const openDeleteModal = (attempt: QuizAttempt) => {
    setDeleteTarget(attempt);
    setConfirmCode(generateConfirmCode(6));
    setInputCode('');
    setDeleteError('');
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setConfirmCode('');
    setInputCode('');
    setDeleteError('');
  };

const handleConfirmDeleteAttempt = async () => {
  if (!deleteTarget) return;
  if (inputCode.trim().toUpperCase() !== confirmCode) {
    setDeleteError('Mã xác nhận chưa đúng. Vui lòng nhập lại chính xác.');
    return;
  }

  setDeleting(true);
  setDeleteError('');

  const { data: deletedRows, error } = await supabase
    .from('quiz_attempts')
    .delete()
    .eq('id', deleteTarget.id)
    .select('id');

  setDeleting(false);

  if (error) {
    setDeleteError(`Xóa thất bại: ${error.message}`);
    return;
  }

  if (!deletedRows || deletedRows.length === 0) {
    setDeleteError(
      'Database không xóa dòng nào (có thể thiếu quyền RLS DELETE hoặc sai id).'
    );
    return;
  }

  const deletedId = deleteTarget.id;
  setAttempts((prev) => {
    const next = prev.filter((item) => item.id !== deletedId);
    if (selectedAttemptId === deletedId) {
      setSelectedAttemptId(next[0]?.id ?? null);
    }
    return next;
  });

  closeDeleteModal();
};
  // 1. Phổ điểm thang 10
  const scoreDistribution = useMemo<ScoreBucket[]>(() => {
    const buckets: ScoreBucket[] = [
      { label: '0 - 2.0', min: 0, max: 2.0, count: 0 },
      { label: '2.5 - 4.5', min: 2.5, max: 4.5, count: 0 },
      { label: '5.0 - 6.5', min: 5.0, max: 6.5, count: 0 },
      { label: '7.0 - 8.5', min: 7.0, max: 8.5, count: 0 },
      { label: '9.0 - 10', min: 9.0, max: 10.0, count: 0 },
    ];

    for (const a of filteredAttempts) {
      const s = getAttemptScore10(a);
      if (s < 2.5) buckets[0].count += 1;
      else if (s < 5.0) buckets[1].count += 1;
      else if (s < 7.0) buckets[2].count += 1;
      else if (s < 9.0) buckets[3].count += 1;
      else buckets[4].count += 1;
    }
    return buckets;
  }, [filteredAttempts]);

  const maxBucketCount = useMemo(
    () => Math.max(1, ...scoreDistribution.map((b) => b.count)),
    [scoreDistribution]
  );

  const avgScore10 = useMemo(() => {
    if (!filteredAttempts.length) return 0;
    const sum = filteredAttempts.reduce((acc, a) => acc + getAttemptScore10(a), 0);
    return Number((sum / filteredAttempts.length).toFixed(2));
  }, [filteredAttempts]);

  // 2. Tỉ lệ trả lời đúng từng câu
  const questionStats = useMemo<QuestionStat[]>(() => {
    const statsMap = new Map<number, { correct: number; total: number }>();

    for (const a of filteredAttempts) {
      const summaries = parseAnswerSummaries(a);
      for (const s of summaries) {
        const prev = statsMap.get(s.questionIndex) ?? { correct: 0, total: 0 };
        prev.total += 1;
        if (s.isCorrect) prev.correct += 1;
        statsMap.set(s.questionIndex, prev);
      }
    }

    const activeQuiz = selectedQuizId !== 'all' ? quizMap[selectedQuizId] : undefined;
    const indices = Array.from(statsMap.keys()).sort((a, b) => a - b);

    return indices.map((qIdx) => {
      const st = statsMap.get(qIdx)!;
      const qObj = activeQuiz?.questions?.[qIdx];
      return {
        questionIndex: qIdx,
        questionText: qObj?.question?.trim() || `Câu ${qIdx + 1}`,
        correctCount: st.correct,
        totalCount: st.total,
        rate: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
      };
    });
  }, [filteredAttempts, selectedQuizId, quizMap]);

  // Danh sách câu trả lời đã sắp xếp tăng dần theo thứ tự câu hỏi gốc
  const activeSummaries = useMemo(
    () => (activeAttempt ? parseAnswerSummaries(activeAttempt) : []),
    [activeAttempt]
  );

  const isCodeMatched = inputCode.trim().toUpperCase() === confirmCode && confirmCode !== '';

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
  <div className="flex items-center gap-3">
    <Link
      href="/"
      title="Về trang chủ"
      aria-label="Về trang chủ"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-lg text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-indigo-600"
    >
      🏠
    </Link>
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Phổ điểm &amp; Theo dõi bài làm</h1>
      <p className="text-sm text-slate-500">
        Xem phổ điểm, tỉ lệ đúng từng câu và chi tiết bài làm của từng học sinh.
      </p>
    </div>
  </div>

  <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
    <Link
      href="/admin"
      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
    >
      Quản trị bộ đề
    </Link>
    <AdminAccountButtons />
  </div>
</div>

      {/* Bộ lọc */}
      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-600">Bộ đề:</label>
          <select
            value={selectedQuizId}
            onChange={(e) => setSelectedQuizId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-900"
          >
            <option value="all">Tất cả bộ đề ({quizzes.length})</option>
            {quizzes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-600">Lớp:</label>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-900"
          >
            <option value="all">Tất cả lớp</option>
            {classOptions.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
          <span>
            Số lượt làm: <strong className="text-slate-900">{filteredAttempts.length}</strong>
          </span>
          <span>
            Điểm TB: <strong className="text-indigo-700">{avgScore10}/10</strong>
          </span>
        </div>
      </section>

      {loading ? (
        <p className="text-sm text-slate-500">Đang tải dữ liệu thống kê...</p>
      ) : (
        <>
          {/* Phổ điểm + Tỉ lệ đúng từng câu */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Phổ điểm */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">📊 Phổ điểm (Thang 10)</h2>
              {filteredAttempts.length === 0 ? (
                <p className="text-sm text-slate-500">Chưa có dữ liệu lượt làm phù hợp.</p>
              ) : (
                <div className="space-y-3">
                  {scoreDistribution.map((bucket) => {
                    const pct = Math.round((bucket.count / filteredAttempts.length) * 100);
                    const widthPct = Math.round((bucket.count / maxBucketCount) * 100);
                    return (
                      <div key={bucket.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-700">{bucket.label} điểm</span>
                          <span className="text-slate-600">
                            {bucket.count} lượt ({pct}%)
                          </span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 transition-all"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Tỉ lệ trả lời đúng từng câu */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">
                🎯 Tỉ lệ trả lời đúng từng câu
              </h2>
              {questionStats.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Chưa có dữ liệu chi tiết từng câu (<code>answers_summary</code>).
                </p>
              ) : (
                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                  {questionStats.map((st) => (
                    <div
                      key={st.questionIndex}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                    >
                      <div className="mb-1.5 flex items-start justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-800">
                          Câu {st.questionIndex + 1}:{' '}
                          <span className="font-medium text-slate-700">{st.questionText}</span>
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 font-extrabold ${
                            st.rate >= 70
                              ? 'bg-emerald-100 text-emerald-800'
                              : st.rate >= 40
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {st.rate}% ({st.correctCount}/{st.totalCount})
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full ${
                            st.rate >= 70
                              ? 'bg-emerald-500'
                              : st.rate >= 40
                              ? 'bg-amber-400'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${st.rate}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Danh sách lượt làm + Chi tiết câu trả lời của học sinh */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                Danh sách lượt làm ({filteredAttempts.length})
              </h2>

              {filteredAttempts.length === 0 ? (
                <p className="text-sm text-slate-500">Không có lượt làm nào.</p>
              ) : (
                <div className="max-h-[65vh] divide-y divide-slate-100 overflow-y-auto pr-1">
                  {filteredAttempts.map((a) => {
                    const isSelected = activeAttempt?.id === a.id;
                    const score = getAttemptScore10(a);
                    return (
                      <div
                        key={a.id}
                        className={`flex items-center justify-between gap-2 px-3 py-3 transition ${
                          isSelected
                            ? 'rounded-xl bg-indigo-50 ring-1 ring-indigo-200'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedAttemptId(a.id)}
                          className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-slate-900">
                              {a.student_name}
                              {a.class_name && (
                                <span className="ml-1.5 text-xs font-medium text-slate-500">
                                  ({a.class_name})
                                </span>
                              )}
                            </div>
                            <div className="truncate text-xs text-slate-500">
                              {a.quiz_title || quizMap[a.quiz_id]?.title || 'Bộ đề'}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="text-xs font-extrabold text-indigo-700">
                              {score} điểm
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {a.correct_count}/{a.total_questions} câu
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => openDeleteModal(a)}
                          title="Xóa kết quả học sinh này"
                          className="shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                        >
                          🗑
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Chi tiết câu trả lời (sắp xếp theo thứ tự câu hỏi)
                </h2>
                {activeAttempt && (
                  <button
                    type="button"
                    onClick={() => openDeleteModal(activeAttempt)}
                    className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    🗑 Xóa kết quả
                  </button>
                )}
              </div>

              {!activeAttempt ? (
                <p className="text-sm text-slate-500">
                  Chọn một lượt làm bên trái để xem chi tiết.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3.5 text-xs">
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">
                        {activeAttempt.student_name}
                      </div>
                      <div className="text-slate-600">
                        Lớp: <strong>{activeAttempt.class_name || '—'}</strong> • Bộ đề:{' '}
                        <strong>
                          {activeAttempt.quiz_title ||
                            quizMap[activeAttempt.quiz_id]?.title ||
                            '—'}
                        </strong>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-block rounded-lg bg-emerald-100 px-2.5 py-1 font-extrabold text-emerald-900">
                        {getAttemptScore10(activeAttempt)} điểm ({activeAttempt.correct_count}/
                        {activeAttempt.total_questions})
                      </span>
                      {activeAttempt.submitted_at && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          {new Date(activeAttempt.submitted_at).toLocaleString('vi-VN')}
                        </div>
                      )}
                    </div>
                  </div>

                  {activeSummaries.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      Lượt làm này chưa lưu chi tiết từng câu trả lời.
                    </p>
                  ) : (
                    <div className="max-h-[55vh] space-y-2.5 overflow-y-auto pr-1">
                      {activeSummaries.map((item, idx) => {
                        const qObj =
                          quizMap[activeAttempt.quiz_id]?.questions?.[item.questionIndex];
                        return (
                          <div
                            key={`${item.questionIndex}-${idx}`}
                            className={`rounded-xl border p-3.5 text-xs ${
                              item.isCorrect
                                ? 'border-emerald-200 bg-emerald-50/50'
                                : 'border-rose-200 bg-rose-50/50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-bold text-slate-900">
                                Câu {item.questionIndex + 1}
                                {qObj?.question ? `: ${qObj.question}` : ''}
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 font-extrabold ${
                                  item.isCorrect
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-rose-600 text-white'
                                }`}
                              >
                                {item.isCorrect ? '✓ Đúng' : '✕ Sai'}
                              </span>
                            </div>
                            <div className="mt-2 space-y-1 text-slate-700">
                              <div>
                                <strong>Học sinh chọn:</strong> {item.userAnswerLabel}
                              </div>
                              {!item.isCorrect && item.correctAnswerLabel && (
                                <div className="text-emerald-800">
                                  <strong>Đáp án đúng:</strong> {item.correctAnswerLabel}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* Modal xác nhận mã trước khi xóa kết quả học sinh */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">
              Xác nhận xóa kết quả học sinh
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Bạn đang xóa bài làm của{' '}
              <strong className="text-slate-900">{deleteTarget.student_name}</strong>
              {deleteTarget.class_name ? ` (${deleteTarget.class_name})` : ''} —{' '}
              <strong>
                {deleteTarget.correct_count}/{deleteTarget.total_questions} câu đúng
              </strong>
              . Hành động này không thể hoàn tác.
            </p>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-center">
              <div className="text-[11px] font-semibold text-amber-800">
                Nhập chính xác mã xác nhận bên dưới để xóa:
              </div>
              <div className="mt-1 select-all font-mono text-2xl font-extrabold tracking-[0.25em] text-amber-950">
                {confirmCode}
              </div>
            </div>

            <div className="mt-4">
              <input
                type="text"
                autoFocus
                value={inputCode}
                onChange={(e) => {
                  setInputCode(e.target.value.toUpperCase());
                  setDeleteError('');
                }}
                placeholder="Nhập mã xác nhận (6 ký tự)"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center font-mono text-sm font-bold uppercase tracking-widest text-slate-900 focus:border-rose-500 focus:outline-none"
              />
            </div>

            {deleteError && (
              <p className="mt-2 text-xs font-semibold text-rose-600">{deleteError}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={closeDeleteModal}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!isCodeMatched || deleting}
                onClick={handleConfirmDeleteAttempt}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}