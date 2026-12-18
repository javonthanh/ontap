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
    ? 'min-h-screen bg-[#070D1F] text-slate-50 transition-colors duration-200'
    : 'min-h-screen bg-gradient-to-b from-[#FFFBEB] via-[#F0F9FF] to-emerald-50/40 text-slate-900 transition-colors duration-200';

  const cardClass = isNight
    ? 'rounded-2xl border border-indigo-400/30 bg-[#111D3B] shadow-lg shadow-black/25'
    : 'rounded-2xl border border-sky-200/90 bg-white/95 shadow-sm shadow-sky-900/5';

  const btnSecondary = isNight
    ? 'flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/35 bg-[#192A54] text-xs font-bold text-slate-100 transition hover:border-amber-300/60 hover:bg-[#22386E]'
    : 'flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-white text-xs font-bold text-sky-950 transition hover:border-sky-400 hover:bg-sky-50';

  return (
    <div className={shellClass}>
      {/* Topbar: mobile dùng nút biểu tượng gọn, desktop hiện đầy đủ */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isNight ? 'border-indigo-400/20 bg-[#070D1F]/90' : 'border-sky-200/80 bg-[#FFFBEB]/90'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-emerald-500 text-base text-white shadow-sm sm:h-10 sm:w-10 sm:text-lg">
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
                Luyện tập Tiểu học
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
              className={`${btnSecondary} h-9 w-9 p-0 sm:h-auto sm:w-auto sm:px-3.5 sm:py-2`}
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
              className={`${btnSecondary} h-9 w-9 p-0 disabled:opacity-50 sm:h-auto sm:w-auto sm:px-3.5 sm:py-2`}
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
              className={`${btnSecondary} h-9 w-9 p-0 sm:h-auto sm:w-auto sm:px-3.5 sm:py-2`}
            >
              <span>📊</span>
              <span className="hidden sm:inline">Thống kê</span>
            </Link>

            <Link
              href="/admin"
              aria-label="Quản trị"
              title="Quản trị"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 text-xs font-extrabold text-white shadow-sm transition hover:from-sky-500 hover:to-indigo-500 sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-2"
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
              ? 'border-indigo-400/30 bg-gradient-to-br from-[#122044] via-[#172B5E] to-[#0F3D4C] shadow-xl shadow-black/30'
              : 'border-sky-200 bg-gradient-to-br from-sky-500 via-indigo-600 to-teal-500 text-white shadow-md shadow-sky-900/10'
          }`}
        >
          <div className="relative z-10 max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur">
              ✨ Đọc to · Đổi màu từ · Kéo thả
            </span>
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">
              Chọn bộ đề và luyện tập ngay
            </h1>
            <p className={`text-xs sm:text-sm ${isNight ? 'text-slate-200' : 'text-sky-50'}`}>
              Tự động lưu tiến độ, hỗ trợ chữ to và chế độ sáng/tối.
            </p>

            <div className="pt-2">
              <div className="relative max-w-md">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên bộ đề, môn, khối..."
                  className={`w-full rounded-2xl border px-4 py-3 text-sm font-medium shadow-sm focus:outline-none ${
                    isNight
                      ? 'border-indigo-300/35 bg-[#070D1F]/85 text-white placeholder:text-slate-400 focus:border-amber-300'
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
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-xl">
              📚
            </span>
          </div>

          <div className={cardClass + ' flex items-center justify-between p-4'}>
            <div>
              <div className={`text-xs font-semibold ${isNight ? 'text-slate-300' : 'text-slate-500'}`}>
                Tổng số câu hỏi
              </div>
              <div className="mt-0.5 text-2xl font-extrabold">{totalQuestions}</div>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-xl">
              🧩
            </span>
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
                Giao diện (chạm để đổi)
              </div>
              <div className="mt-0.5 text-lg font-extrabold">
                {isNight ? '🌙 Ban đêm' : '☀️ Ban ngày'}
              </div>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-xl">
              {isNight ? '🌙' : '☀️'}
            </span>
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
              <h3 className="text-base font-extrabold">Chưa có bộ đề</h3>
              <p className={`text-xs ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
                Tải từ máy chủ hoặc tạo bộ đề mới.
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
                              ? 'bg-sky-500/20 text-sky-200'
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
                        className="flex-1 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-500 px-4 py-2.5 text-center text-xs font-extrabold text-slate-950 shadow-sm transition hover:from-emerald-300 hover:to-emerald-400"
                      >
                        ▶ Bắt đầu làm bài
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteLocal(quiz.id)}
                        title="Xóa khỏi máy"
                        className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                          isNight
                            ? 'border-rose-400/35 text-rose-300 hover:bg-rose-500/20'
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