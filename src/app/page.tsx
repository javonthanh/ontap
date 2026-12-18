'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { QuizAttempt, QuizRecord } from '@/lib/quiz-types';
import { getLocalQuizzesMap, saveQuizToLocal } from '@/lib/local-quiz-storage';

interface TopStudentEntry {
  key: string;
  student_name: string;
  class_name: string;
  best_correct: number;
  total_questions: number;
}

export default function StudentHomePage() {
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [localMap, setLocalMap] = useState<Record<string, QuizRecord & { syncedAt: string }>>({});
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLocalMap(getLocalQuizzesMap());
    (async () => {
      const [{ data: qData }, { data: aData }] = await Promise.all([
        supabase
          .from('quizzes')
          .select('*')
          .eq('is_published', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('quiz_attempts')
          .select('id,quiz_id,quiz_title,student_name,class_name,correct_count,total_questions,status')
          .eq('status', 'completed'),
      ]);
      setQuizzes((qData as QuizRecord[]) ?? []);
      setAttempts((aData as QuizAttempt[]) ?? []);
      setLoading(false);
    })();
  }, []);

  const handleSyncQuiz = (quiz: QuizRecord) => {
    setSyncingId(quiz.id);
    saveQuizToLocal(quiz);
    setLocalMap(getLocalQuizzesMap());
    setTimeout(() => setSyncingId(null), 250);
  };

  // Số học sinh duy nhất đã tham gia theo từng bộ đề
  const participantsByQuiz = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    for (const a of attempts) {
      if (!a.quiz_id) continue;
      if (!map[a.quiz_id]) map[a.quiz_id] = new Set();
      const studentKey = `${(a.class_name || '').trim().toLowerCase()}__${(a.student_name || '').trim().toLowerCase()}`;
      map[a.quiz_id].add(studentKey);
    }
    return map;
  }, [attempts]);

  // Top 20 học sinh trả lời nhiều câu đúng nhất, nhóm theo bộ đề
  const top20GroupedByQuiz = useMemo(() => {
    const quizStudentBest: Record<string, Record<string, TopStudentEntry>> = {};
    const quizTitles: Record<string, string> = {};

    for (const a of attempts) {
      if (!a.quiz_id) continue;
      quizTitles[a.quiz_id] = a.quiz_title || 'Bộ đề';
      if (!quizStudentBest[a.quiz_id]) quizStudentBest[a.quiz_id] = {};
      const key = `${(a.class_name || '').trim().toLowerCase()}__${(a.student_name || '').trim().toLowerCase()}`;
      const prev = quizStudentBest[a.quiz_id][key];
      if (!prev || a.correct_count > prev.best_correct) {
        quizStudentBest[a.quiz_id][key] = {
          key,
          student_name: a.student_name,
          class_name: a.class_name || '',
          best_correct: a.correct_count,
          total_questions: a.total_questions,
        };
      }
    }

    return Object.entries(quizStudentBest).map(([quizId, studentMap]) => ({
      quizId,
      quizTitle: quizTitles[quizId],
      students: Object.values(studentMap)
        .sort((a, b) => b.best_correct - a.best_correct)
        .slice(0, 20),
    }));
  }, [attempts]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ôn Tập Kiểm Tra</h1>
          <p className="text-sm text-slate-600">
            Nhấn <strong>Đồng bộ</strong> để tải bộ câu hỏi về trình duyệt, sau đó bấm <strong>Bắt đầu luyện tập</strong>.
          </p>
        </div>
        <Link
          href="/admin"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Quản trị / Thống kê
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-8">
        {/* CỘT TRÁI 6/8: DANH MỤC BỘ CÂU HỎI */}
        <section className="lg:col-span-6">
          <h2 className="mb-4 text-lg font-bold text-slate-800">
            Danh mục bộ câu hỏi ({quizzes.length})
          </h2>

          {loading ? (
            <p className="text-sm text-slate-500">Đang tải danh sách bộ đề...</p>
          ) : quizzes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Chưa có bộ đề nào được mở.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {quizzes.map((q) => {
                const isSynced = Boolean(localMap[q.id]);
                const syncedTime = localMap[q.id]?.syncedAt
                  ? new Date(localMap[q.id].syncedAt).toLocaleString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      day: '2-digit',
                      month: '2-digit',
                    })
                  : '';
                const participantCount = participantsByQuiz[q.id]?.size ?? 0;

                return (
                  <div
                    key={q.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                          {q.questions?.length ?? 0} câu
                        </span>
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                          {participantCount} học sinh tham gia
                        </span>
                        {q.class_target && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                            {q.class_target}
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-bold text-slate-900">{q.title}</h3>
                      {q.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">{q.description}</p>
                      )}
                      {isSynced && (
                        <p className="mt-2 text-[11px] font-medium text-emerald-600">
                          ✓ Đã lưu local lúc {syncedTime}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => handleSyncQuiz(q)}
                        className="rounded-lg border border-indigo-300 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        {syncingId === q.id
                          ? 'Đang đồng bộ...'
                          : isSynced
                          ? '↻ Đồng bộ lại'
                          : '↓ Đồng bộ'}
                      </button>

                      {isSynced ? (
                        <Link
                          href={`/quiz/${q.id}`}
                          className="flex-1 rounded-lg bg-indigo-600 px-4 py-2 text-center text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                          Bắt đầu luyện tập
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="flex-1 cursor-not-allowed rounded-lg bg-slate-200 px-4 py-2 text-center text-xs font-semibold text-slate-500"
                          title="Hãy nhấn Đồng bộ để tải đề về máy trước"
                        >
                          Cần đồng bộ trước
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* CỘT PHẢI 2/8: TOP 20 HỌC SINH TRẢ LỜI ĐÚNG NHẤT NHÓM THEO BỘ ĐỀ */}
        <aside className="lg:col-span-2">
          <div className="sticky top-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              🏆 Top 20 trả lời đúng nhất
            </h2>

            {top20GroupedByQuiz.length === 0 ? (
              <p className="text-xs text-slate-500">Chưa có dữ liệu học sinh nộp bài.</p>
            ) : (
              <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
                {top20GroupedByQuiz.map((group) => (
                  <div key={group.quizId} className="space-y-1.5">
                    <div className="rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-800">
                      {group.quizTitle}
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {group.students.map((st, idx) => (
                        <li
                          key={st.key}
                          className="flex items-center justify-between gap-2 py-1.5 text-xs"
                        >
                          <div className="min-w-0 flex-1 truncate">
                            <span className="mr-1.5 font-bold text-indigo-600">#{idx + 1}</span>
                            <span className="font-medium text-slate-800">{st.student_name}</span>
                            {st.class_name && (
                              <span className="ml-1 text-[10px] text-slate-400">
                                ({st.class_name})
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700">
                            {st.best_correct}/{st.total_questions}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}