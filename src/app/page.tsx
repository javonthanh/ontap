'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { QuizAttempt, QuizRecord } from '@/lib/quiz-types';
import { getLocalQuizzesMap, saveQuizToLocal } from '@/lib/local-quiz-storage';

const THEME_STORAGE_KEY = 'study_app_theme_mode_v1';
type ThemeMode = 'day' | 'night';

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
  const [themeMode, setThemeMode] = useState<ThemeMode>('day');

  const isNight = themeMode === 'night';

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'night' || savedTheme === 'day') {
        setThemeMode(savedTheme);
      }
    } catch {
      // Bỏ qua lỗi đọc localStorage
    }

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

  const toggleTheme = () => {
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

  const shellClass = isNight
    ? 'min-h-screen bg-[#070D1F] text-slate-50 transition-colors duration-200'
    : 'min-h-screen bg-gradient-to-b from-[#FDE68A]/55 via-[#E0F2FE] to-[#D1FAE5]/80 text-slate-900 transition-colors duration-200';

  const cardClass = isNight
    ? 'rounded-2xl border border-indigo-400/30 bg-[#111D3B] shadow-lg shadow-black/25'
    : 'rounded-2xl border border-teal-700/15 bg-[#F6FBF7] shadow-sm shadow-teal-950/5';

  const themeBtnClass = isNight
    ? 'flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-400/35 bg-[#192A54] text-xs font-bold text-slate-100 transition hover:border-amber-300/60 hover:bg-[#22386E] sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-2'
    : 'flex h-9 w-9 items-center justify-center rounded-xl border border-teal-700/20 bg-[#E6F4F1] text-xs font-bold text-teal-950 transition hover:border-teal-600/40 hover:bg-[#D5ECE7] sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-2';

  return (
    <main className={shellClass}>
      <div className="mx-auto max-w-7xl px-3 py-5 sm:px-4 sm:py-8">
        {/* Header */}
        <div
          className={`mb-6 flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-3 backdrop-blur-md sm:gap-4 sm:px-5 sm:py-4 ${
            isNight
              ? 'border-indigo-400/25 bg-[#111D3B]/90'
              : 'border-teal-700/15 bg-[#FEF3C7]/90'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-emerald-500 text-lg text-amber-100 shadow-sm sm:h-11 sm:w-11 sm:text-xl">
              🎓
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-tight sm:text-2xl">
                Ôn Tập Kiểm Tra
              </h1>
              <p
                className={`truncate text-xs sm:text-sm ${
                  isNight ? 'text-slate-300' : 'text-teal-950/75'
                }`}
              >
                Nhấn <strong>Đồng bộ</strong> để tải đề, rồi <strong>Bắt đầu luyện tập</strong>.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isNight}
              aria-label={isNight ? 'Chuyển sang ban ngày' : 'Chuyển sang ban đêm'}
              title={isNight ? 'Ban ngày' : 'Ban đêm'}
              className={themeBtnClass}
            >
              <span>{isNight ? '☀️' : '🌙'}</span>
              <span className="hidden sm:inline">{isNight ? 'Ban ngày' : 'Ban đêm'}</span>
            </button>

            <Link
              href="/admin"
              aria-label="Quản trị / Thống kê"
              title="Quản trị / Thống kê"
              className={
                isNight
                  ? 'flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/40 bg-gradient-to-r from-sky-600 to-indigo-600 text-xs font-extrabold text-amber-50 shadow-sm transition hover:from-sky-500 hover:to-indigo-500 sm:h-auto sm:w-auto sm:gap-1.5 sm:px-4 sm:py-2'
                  : 'flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 text-xs font-extrabold text-amber-50 shadow-sm transition hover:from-teal-500 hover:to-sky-500 sm:h-auto sm:w-auto sm:gap-1.5 sm:px-4 sm:py-2'
              }
            >
              <span>⚙️</span>
              <span className="hidden sm:inline">Quản trị / Thống kê</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-8">
          {/* CỘT TRÁI 6/8: DANH MỤC BỘ CÂU HỎI */}
          <section className="min-w-0 lg:col-span-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="truncate text-base font-extrabold sm:text-lg">
                Danh mục bộ câu hỏi ({quizzes.length})
              </h2>
              {/* <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  isNight ? 'bg-amber-400/20 text-amber-300' : 'bg-amber-200/80 text-amber-950'
                }`}
              >
                {isNight ? '🌙 Ban đêm' : '☀️ Ban ngày'}
              </span> */}
            </div>

            {loading ? (
              <div className={cardClass + ' p-8 text-center text-sm opacity-75'}>
                Đang tải danh sách bộ đề...
              </div>
            ) : quizzes.length === 0 ? (
              <div
                className={`rounded-2xl border border-dashed p-8 text-center text-sm ${
                  isNight
                    ? 'border-indigo-400/35 bg-[#111D3B] text-slate-300'
                    : 'border-teal-700/25 bg-[#F6FBF7] text-teal-950/75'
                }`}
              >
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
                      className={
                        cardClass +
                        ' flex min-w-0 flex-col justify-between p-5 transition hover:-translate-y-0.5'
                      }
                    >
                      <div className="min-w-0">
                        <div className="mb-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                          <span
                            className={`rounded-lg px-2 py-0.5 font-bold ${
                              isNight
                                ? 'bg-indigo-500/25 text-indigo-200'
                                : 'bg-sky-100 text-sky-900'
                            }`}
                          >
                            {q.questions?.length ?? 0} câu
                          </span>
                          <span
                            className={`rounded-lg px-2 py-0.5 font-bold ${
                              isNight
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {participantCount} HS tham gia
                          </span>
                          {q.class_target && (
                            <span
                              className={`max-w-[110px] truncate rounded-lg px-2 py-0.5 font-semibold ${
                                isNight
                                  ? 'bg-[#192A54] text-slate-300'
                                  : 'bg-amber-200/75 text-amber-950'
                              }`}
                              title={q.class_target}
                            >
                              {q.class_target}
                            </span>
                          )}
                        </div>

                        <h3 className="truncate text-base font-extrabold" title={q.title}>
                          {q.title}
                        </h3>
                        {q.description && (
                          <p
                            className={`mt-1 line-clamp-2 text-xs ${
                              isNight ? 'text-slate-300' : 'text-teal-950/75'
                            }`}
                            title={q.description}
                          >
                            {q.description}
                          </p>
                        )}
                        {isSynced && (
                          <p
                            className={`mt-2 truncate text-[11px] font-semibold ${
                              isNight ? 'text-emerald-300' : 'text-emerald-700'
                            }`}
                          >
                            ✓ Đã lưu local lúc {syncedTime}
                          </p>
                        )}
                      </div>

                      <div
                        className={`mt-4 flex items-center gap-2 border-t pt-3 ${
                          isNight ? 'border-indigo-400/20' : 'border-teal-700/15'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSyncQuiz(q)}
                          className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                            isNight
                              ? 'border-indigo-400/40 bg-[#192A54] text-indigo-200 hover:bg-[#22386E]'
                              : 'border-teal-700/25 bg-[#E6F4F1] text-teal-950 hover:bg-[#D5ECE7]'
                          }`}
                        >
                          {syncingId === q.id
                            ? 'Đang tải...'
                            : isSynced
                            ? '↻ Đồng bộ lại'
                            : '↓ Đồng bộ'}
                        </button>

                        {isSynced ? (
                          <Link
                            href={`/quiz/${q.id}`}
                            className="min-w-0 flex-1 truncate rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 px-3.5 py-2 text-center text-xs font-extrabold text-slate-950 shadow-sm transition hover:from-emerald-300 hover:to-teal-400"
                          >
                            ▶ Bắt đầu luyện tập
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className={`min-w-0 flex-1 cursor-not-allowed truncate rounded-xl px-3.5 py-2 text-center text-xs font-bold ${
                              isNight
                                ? 'bg-[#192A54]/70 text-slate-400'
                                : 'bg-slate-200/90 text-slate-500'
                            }`}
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
          <aside className="min-w-0 lg:col-span-2">
            <div className={cardClass + ' sticky top-20 p-4'}>
              <h2 className="mb-3 truncate text-sm font-extrabold">
                🏆 Top 20 trả lời đúng nhất
              </h2>

              {top20GroupedByQuiz.length === 0 ? (
                <p className={`text-xs ${isNight ? 'text-slate-400' : 'text-teal-950/70'}`}>
                  Chưa có dữ liệu học sinh nộp bài.
                </p>
              ) : (
                <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
                  {top20GroupedByQuiz.map((group) => (
                    <div key={group.quizId} className="space-y-1.5">
                      <div
                        className={`truncate rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                          isNight
                            ? 'bg-[#192A54] text-amber-200'
                            : 'bg-amber-200/75 text-amber-950'
                        }`}
                        title={group.quizTitle}
                      >
                        {group.quizTitle}
                      </div>
                      <ul
                        className={`divide-y ${
                          isNight ? 'divide-indigo-400/15' : 'divide-teal-700/10'
                        }`}
                      >
                        {group.students.map((st, idx) => (
                          <li
                            key={st.key}
                            className="flex items-center justify-between gap-2 py-1.5 text-xs"
                          >
                            <div
                              className="min-w-0 flex-1 truncate"
                              title={`${st.student_name}${st.class_name ? ` (${st.class_name})` : ''}`}
                            >
                              <span
                                className={`mr-1.5 font-extrabold ${
                                  isNight ? 'text-amber-300' : 'text-teal-700'
                                }`}
                              >
                                #{idx + 1}
                              </span>
                              <span className="font-semibold">{st.student_name}</span>
                              {st.class_name && (
                                <span
                                  className={`ml-1 text-[10px] ${
                                    isNight ? 'text-slate-400' : 'text-teal-950/60'
                                  }`}
                                >
                                  ({st.class_name})
                                </span>
                              )}
                            </div>
                            <span
                              className={`shrink-0 rounded-md px-1.5 py-0.5 font-extrabold ${
                                isNight
                                  ? 'bg-emerald-500/20 text-emerald-200'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}
                            >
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
      </div>
    </main>
  );
}