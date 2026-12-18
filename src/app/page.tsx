'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { QuizRecord } from '@/lib/quiz-types';
import { getLocalQuizzes, saveLocalQuizzes } from '@/lib/local-quiz-storage';

const THEME_STORAGE_KEY = 'study_app_theme_mode_v1';
type ThemeMode = 'day' | 'night';

export default function HomePage() {
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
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

    const localData = getLocalQuizzes();
    setQuizzes(localData);
    setLoading(false);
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

  const handlePullFromCloud = async () => {
    setSyncing(true);
    setStatusMsg(null);
    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .order('created_at', { ascending: false });

    setSyncing(false);
    if (error) {
      setStatusMsg({ type: 'err', text: `Không tải được bộ đề: ${error.message}` });
      return;
    }

    const rows = (data ?? []) as QuizRecord[];
    saveLocalQuizzes(rows);
    setQuizzes(rows);
    setStatusMsg({ type: 'ok', text: `Đã cập nhật ${rows.length} bộ đề về máy.` });
  };

  const handleDeleteLocal = (quizId: string) => {
    const next = quizzes.filter((q) => q.id !== quizId);
    saveLocalQuizzes(next);
    setQuizzes(next);
  };

  const filteredQuizzes = useMemo(() => {
    const kw = search.trim().toLowerCase();
    if (!kw) return quizzes;
    return quizzes.filter(
      (q) =>
        q.title.toLowerCase().includes(kw) ||
        String(q.subject ?? '').toLowerCase().includes(kw) ||
        String(q.grade ?? '').toLowerCase().includes(kw)
    );
  }, [quizzes, search]);

  const totalQuestions = useMemo(
    () => quizzes.reduce((sum, q) => sum + (q.questions?.length ?? 0), 0),
    [quizzes]
  );

  const shellClass = isNight
    ? 'min-h-screen bg-[#0B132B] text-slate-50 transition-colors duration-200'
    : 'min-h-screen bg-gradient-to-b from-[#FFFBEB] via-[#FEF9E7] to-sky-50/60 text-slate-900 transition-colors duration-200';

  const cardClass = isNight
    ? 'rounded-2xl border border-indigo-400/35 bg-[#132043] shadow-lg'
    : 'rounded-2xl border-2 border-sky-200/90 bg-white shadow-sm';

  const btnSecondary = isNight
    ? 'flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-[#1C2E5C] text-xs font-bold text-slate-100 hover:bg-[#253B73]'
    : 'flex items-center gap-1.5 rounded-xl border-2 border-sky-200 bg-white text-xs font-bold text-sky-950 hover:bg-sky-50';

  return (
    <div className={shellClass}>
      {/* Topbar gọn gàng trên mobile, đầy đủ trên desktop */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur ${
          isNight ? 'border-indigo-400/25 bg-[#0B132B]/90' : 'border-amber-200/80 bg-[#FFFBEB]/90'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-base text-white shadow-sm sm:h-10 sm:w-10 sm:text-lg">
              🎓
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold tracking-tight sm:text-base">
                Học Vui Mỗi Ngày
              </div>
              <div
                className={`hidden truncate text-[11px] sm:block ${
                  isNight ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                Luyện tập tương tác · Lộ trình Tiểu học
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isNight}
              aria-label={isNight ? 'Chuyển sang ban ngày' : 'Chuyển sang ban đêm'}
              title={isNight ? 'Ban ngày' : 'Ban đêm'}
              className={`${btnSecondary} px-2.5 py-1.5 sm:px-3.5 sm:py-2`}
            >
              <span>{isNight ? '☀️' : '🌙'}</span>
              <span className="hidden sm:inline">{isNight ? 'Ban ngày' : 'Ban đêm'}</span>
            </button>

            <button
              type="button"
              disabled={syncing}
              onClick={handlePullFromCloud}
              aria-label="Tải bộ đề mới"
              title="Tải bộ đề mới"
              className={`${btnSecondary} px-2.5 py-1.5 disabled:opacity-50 sm:px-3.5 sm:py-2`}
            >
              <span>{syncing ? '⏳' : '☁️'}</span>
              <span className="hidden sm:inline">
                {syncing ? 'Đang tải...' : 'Tải bộ đề mới'}
              </span>
            </button>

            <Link
              href="/attempts"
              aria-label="Thống kê bài làm"
              title="Thống kê bài làm"
              className={`${btnSecondary} px-2.5 py-1.5 sm:px-3.5 sm:py-2`}
            >
              <span>📊</span>
              <span className="hidden sm:inline">Thống kê</span>
            </Link>

            <Link
              href="/admin"
              aria-label="Quản trị bộ đề"
              title="Quản trị bộ đề"
              className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-2.5 py-1.5 text-xs font-extrabold text-white hover:bg-sky-500 sm:px-3.5 sm:py-2"
            >
              <span>⚙️</span>
              <span className="hidden sm:inline">Quản trị</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {/* Hero + Tìm kiếm */}
        <section
          className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 ${
            isNight
              ? 'border-indigo-400/35 bg-gradient-to-r from-[#132043] via-[#182A58] to-[#1D356E]'
              : 'border-sky-200 bg-gradient-to-r from-sky-500 via-indigo-600 to-violet-600 text-white shadow-md'
          }`}
        >
          <div className="relative z-10 max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur">
              ✨ Có giọng đọc, đổi màu từ &amp; kéo thả trực tiếp
            </span>
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">
              Chọn bộ đề và bắt đầu chinh phục điểm 10
            </h1>
            <p className={`text-xs sm:text-sm ${isNight ? 'text-slate-200' : 'text-sky-50'}`}>
              Giao diện tương phản cao, hỗ trợ cỡ chữ lớn, chế độ ban ngày/ban đêm và lưu tiến độ
              làm bài mượt mà.
            </p>

            <div className="pt-2">
              <div className="relative max-w-md">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo tên bộ đề, môn học, khối lớp..."
                  className={`w-full rounded-2xl border px-4 py-3 text-sm font-medium shadow-sm focus:outline-none ${
                    isNight
                      ? 'border-indigo-300/40 bg-[#0B132B]/90 text-white placeholder:text-slate-400 focus:border-amber-400'
                      : 'border-white/40 bg-white text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-amber-300'
                  }`}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Thống kê nhanh */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className={cardClass + ' flex items-center justify-between p-4'}>
            <div>
              <div className={`text-xs font-semibold ${isNight ? 'text-slate-300' : 'text-slate-500'}`}>
                Bộ đề sẵn sàng
              </div>
              <div className="mt-0.5 text-2xl font-extrabold">{quizzes.length}</div>
            </div>
            <span className="text-2xl">📚</span>
          </div>

          <div className={cardClass + ' flex items-center justify-between p-4'}>
            <div>
              <div className={`text-xs font-semibold ${isNight ? 'text-slate-300' : 'text-slate-500'}`}>
                Tổng số câu hỏi
              </div>
              <div className="mt-0.5 text-2xl font-extrabold">{totalQuestions}</div>
            </div>
            <span className="text-2xl">🧩</span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className={
              cardClass +
              ' flex items-center justify-between p-4 text-left transition hover:-translate-y-0.5'
            }
          >
            <div>
              <div className={`text-xs font-semibold ${isNight ? 'text-slate-300' : 'text-slate-500'}`}>
                Chế độ hiển thị (bấm để đổi)
              </div>
              <div className="mt-0.5 text-lg font-extrabold">
                {isNight ? '🌙 Ban đêm' : '☀️ Ban ngày'}
              </div>
            </div>
            <span className="text-2xl">{isNight ? '🌙' : '☀️'}</span>
          </button>
        </section>

        {statusMsg && (
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
              statusMsg.type === 'ok'
                ? isNight
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : isNight
                ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                : 'border-rose-300 bg-rose-50 text-rose-800'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Danh sách bộ đề */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Danh sách bộ đề</h2>
            <span className={`text-xs font-semibold ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
              {filteredQuizzes.length} kết quả
            </span>
          </div>

          {loading ? (
            <div className={cardClass + ' p-8 text-center text-sm opacity-75'}>
              Đang tải danh sách bộ đề...
            </div>
          ) : filteredQuizzes.length === 0 ? (
            <div className={cardClass + ' space-y-3 p-10 text-center'}>
              <div className="text-4xl">📭</div>
              <h3 className="text-base font-extrabold">Chưa có bộ đề phù hợp</h3>
              <p className={`text-xs ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
                Bấm <strong>Tải bộ đề mới</strong> từ máy chủ hoặc tạo bộ đề mới để bắt đầu.
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handlePullFromCloud}
                  className={`${btnSecondary} px-4 py-2`}
                >
                  <span>☁️</span>
                  <span>Tải bộ đề mới</span>
                </button>
                <Link
                  href="/admin"
                  className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-500"
                >
                  + Soạn bộ đề
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredQuizzes.map((quiz) => {
                const qCount = quiz.questions?.length ?? 0;
                return (
                  <article
                    key={quiz.id}
                    className={
                      cardClass +
                      ' group flex flex-col justify-between p-5 transition hover:-translate-y-0.5'
                    }
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                            isNight
                              ? 'bg-sky-500/25 text-sky-200'
                              : 'bg-sky-100 text-sky-900'
                          }`}
                        >
                          {qCount} câu hỏi
                        </span>
                        {quiz.grade && (
                          <span
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              isNight
                                ? 'bg-amber-400/20 text-amber-300'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            Khối {quiz.grade}
                          </span>
                        )}
                      </div>

                      <h3 className="line-clamp-2 text-base font-extrabold leading-snug">
                        {quiz.title}
                      </h3>

                      {quiz.subject && (
                        <p className={`text-xs ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
                          Môn: <strong>{quiz.subject}</strong>
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-200/20 pt-4">
                      <Link
                        href={`/quiz/${quiz.id}`}
                        className="flex-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-center text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
                      >
                        ▶ Bắt đầu làm bài
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteLocal(quiz.id)}
                        title="Xóa khỏi máy"
                        className={`rounded-xl border px-3 py-2.5 text-xs font-bold ${
                          isNight
                            ? 'border-rose-400/40 text-rose-300 hover:bg-rose-500/20'
                            : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                        }`}
                      >
                        ✕
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}