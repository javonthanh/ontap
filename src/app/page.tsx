'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { QuizRecord } from '@/lib/quiz-types';
import {
  getAllLocalQuizzes,
  saveLocalQuiz,
  deleteLocalQuizById,
} from '@/lib/local-quiz-storage';

const THEME_STORAGE_KEY = 'study_app_theme_mode_v1';
type ThemeMode = 'day' | 'night';

export default function HomePage() {
  const [themeMode, setThemeMode] = useState<ThemeMode>('day');
  const isNight = themeMode === 'night';

  const [localQuizzes, setLocalQuizzes] = useState<QuizRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [syncingCloud, setSyncingCloud] = useState(false);
  const [cloudIds, setCloudIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'night' || savedTheme === 'day') {
        setThemeMode(savedTheme);
      }
    } catch {
      // Bỏ qua lỗi localStorage
    }

    const items = getAllLocalQuizzes();
    setLocalQuizzes(items);
    setLoading(false);
    void fetchCloudIndex();
  }, []);

  const toggleTheme = () => {
    setThemeMode((prev) => {
      const next: ThemeMode = prev === 'day' ? 'night' : 'day';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Bỏ qua lỗi localStorage
      }
      return next;
    });
  };

  const fetchCloudIndex = async () => {
    const { data, error } = await supabase.from('quizzes').select('id');
    if (!error && Array.isArray(data)) {
      setCloudIds(new Set(data.map((r) => String(r.id))));
    }
  };

  const handlePullCloudQuizzes = async () => {
    setSyncingCloud(true);
    setToast(null);
    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setSyncingCloud(false);
      setToast({ type: 'err', text: `Không tải được bộ đề: ${error.message}` });
      return;
    }

    const records = (data ?? []) as QuizRecord[];
    records.forEach((rec) => saveLocalQuiz(rec));
    const refreshed = getAllLocalQuizzes();
    setLocalQuizzes(refreshed);
    setCloudIds(new Set(records.map((r) => r.id)));
    setSyncingCloud(false);
    setToast({
      type: 'ok',
      text: `Đã cập nhật ${records.length} bộ đề từ máy chủ về thiết bị.`,
    });
  };

  const handleDeleteLocal = (quizId: string, title: string) => {
    if (!confirm(`Xóa bộ đề "${title}" khỏi thiết bị này?`)) return;
    deleteLocalQuizById(quizId);
    setLocalQuizzes(getAllLocalQuizzes());
    setToast({ type: 'ok', text: `Đã xóa "${title}" khỏi bộ nhớ cục bộ.` });
  };

  const filteredQuizzes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return localQuizzes;
    return localQuizzes.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.subject ?? '').toLowerCase().includes(q) ||
        (item.grade ?? '').toLowerCase().includes(q)
    );
  }, [localQuizzes, search]);

  const totalQuestions = useMemo(
    () => localQuizzes.reduce((acc, item) => acc + (item.questions?.length ?? 0), 0),
    [localQuizzes]
  );

  const shellClass = isNight
    ? 'min-h-screen bg-[#0B132B] text-slate-50'
    : 'min-h-screen bg-[#FFFBEB] text-slate-900';

  const panelClass = isNight
    ? 'rounded-2xl border border-indigo-400/35 bg-[#132043] shadow-lg'
    : 'rounded-2xl border-2 border-sky-200 bg-white shadow-sm';

  const subtleBtn = isNight
    ? 'rounded-xl border border-indigo-400/40 bg-[#1C2E5C] px-3.5 py-2 text-xs font-bold text-slate-100 hover:bg-[#253B73] transition'
    : 'rounded-xl border-2 border-sky-200 bg-white px-3.5 py-2 text-xs font-bold text-sky-950 hover:bg-sky-50 transition';

  return (
    <div className={shellClass}>
      {/* Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur ${
          isNight
            ? 'border-indigo-400/30 bg-[#0B132B]/90'
            : 'border-amber-200/90 bg-[#FFFBEB]/90'
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-lg font-black text-white shadow-sm">
              🎓
            </div>
            <div>
              <p className="text-sm font-black tracking-tight sm:text-base">
                StudyHub Tiểu học
              </p>
              <p className={`text-[11px] ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
                Luyện tập tương tác • Đọc & tô màu từ • Đồng bộ đám mây
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePullCloudQuizzes}
              disabled={syncingCloud}
              className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm hover:bg-emerald-400 disabled:opacity-60"
            >
              {syncingCloud ? '⏳ Đang tải đề...' : '↓ Tải đề mới'}
            </button>
            <Link href="/admin" className={subtleBtn}>
              🛠 Quản lý đề
            </Link>
            <Link href="/results" className={subtleBtn}>
              📊 Bảng điểm
            </Link>
            <button type="button" onClick={toggleTheme} className={subtleBtn}>
              {isNight ? '☀️ Ban ngày' : '🌙 Ban đêm'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-8">
        {/* Hero Banner */}
        <section
          className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 ${
            isNight
              ? 'border-indigo-400/35 bg-gradient-to-br from-[#162754] via-[#132043] to-[#0E1730]'
              : 'border-sky-200 bg-gradient-to-br from-sky-50 via-white to-amber-50'
          }`}
        >
          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                  isNight
                    ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40'
                    : 'bg-sky-100 text-sky-900 ring-1 ring-sky-300'
                }`}
              >
                ✨ Sẵn sàng cho mọi tiết ôn tập
              </span>
              <h1 className="text-2xl font-black tracking-tight sm:text-4xl">
                Học vui, nhớ lâu với bộ đề tương tác
              </h1>
              <p className={`text-sm sm:text-base ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
                Hỗ trợ kéo thả ghép nối, điền khuyết thông minh, giọng đọc đổi màu theo từng từ,
                tùy chỉnh cỡ chữ và chế độ ban đêm dịu mắt.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:min-w-[330px]">
              <div className={panelClass + ' p-3.5 text-center'}>
                <div className="text-xl font-black text-sky-500">{localQuizzes.length}</div>
                <div className="mt-0.5 text-[11px] font-semibold opacity-80">Bộ đề</div>
              </div>
              <div className={panelClass + ' p-3.5 text-center'}>
                <div className="text-xl font-black text-amber-400">{totalQuestions}</div>
                <div className="mt-0.5 text-[11px] font-semibold opacity-80">Câu hỏi</div>
              </div>
              <div className={panelClass + ' p-3.5 text-center'}>
                <div className="text-xl font-black text-emerald-500">{cloudIds.size}</div>
                <div className="mt-0.5 text-[11px] font-semibold opacity-80">Trên mây</div>
              </div>
            </div>
          </div>
        </section>

        {toast && (
          <div
            className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-sm font-bold ${
              toast.type === 'ok'
                ? isNight
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-emerald-400 bg-emerald-50 text-emerald-900'
                : isNight
                ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                : 'border-rose-400 bg-rose-50 text-rose-900'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-4 rounded-lg px-2 py-0.5 text-xs hover:bg-black/10"
            >
              ✕
            </button>
          </div>
        )}

        {/* Tìm kiếm & tiêu đề danh sách */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-extrabold sm:text-xl">Danh sách bộ đề</h2>
              <p className={`text-xs ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
                Chọn một bộ đề để bắt đầu làm bài ngay trên thiết bị.
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên đề, môn học, khối lớp..."
                className={`w-full rounded-xl border-2 px-4 py-2.5 text-sm focus:outline-none ${
                  isNight
                    ? 'border-indigo-400/40 bg-[#132043] text-slate-50 placeholder:text-slate-400 focus:border-amber-400'
                    : 'border-sky-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-sky-500'
                }`}
              />
            </div>
          </div>

          {loading ? (
            <div className={panelClass + ' p-10 text-center text-sm font-semibold opacity-75'}>
              Đang tải danh sách bộ đề...
            </div>
          ) : filteredQuizzes.length === 0 ? (
            <div className={panelClass + ' space-y-3 p-10 text-center'}>
              <div className="text-3xl">📚</div>
              <h3 className="text-base font-extrabold">
                {search ? 'Không tìm thấy bộ đề phù hợp' : 'Chưa có bộ đề nào trên thiết bị'}
              </h3>
              <p className={`mx-auto max-w-md text-xs ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
                Bạn có thể bấm <strong>Tải đề mới</strong> để đồng bộ từ máy chủ hoặc vào{' '}
                <strong>Quản lý đề</strong> để tạo bộ đề đầu tiên.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handlePullCloudQuizzes}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                >
                  ↓ Tải đề mới
                </button>
                <Link href="/admin" className={subtleBtn}>
                  + Tạo bộ đề
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredQuizzes.map((quiz) => {
                const qCount = quiz.questions?.length ?? 0;
                const onCloud = cloudIds.has(quiz.id);

                return (
                  <article
                    key={quiz.id}
                    className={
                      panelClass +
                      ' group flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-sky-400'
                    }
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={`rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold ${
                              isNight
                                ? 'bg-sky-500/25 text-sky-200'
                                : 'bg-sky-100 text-sky-900'
                            }`}
                          >
                            {qCount} câu
                          </span>
                          {quiz.grade && (
                            <span
                              className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                                isNight
                                  ? 'bg-amber-400/20 text-amber-300'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {quiz.grade}
                            </span>
                          )}
                        </div>

                        <span
                          title={onCloud ? 'Đã có trên máy chủ' : 'Chỉ lưu trên máy'}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            onCloud
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-slate-500/20 text-slate-400'
                          }`}
                        >
                          {onCloud ? '☁️ Cloud' : '💾 Máy'}
                        </span>
                      </div>

                      <h3 className="line-clamp-2 text-base font-extrabold leading-snug">
                        {quiz.title}
                      </h3>

                      {quiz.subject && (
                        <p className={`text-xs font-medium ${isNight ? 'text-slate-300' : 'text-slate-600'}`}>
                          Môn: {quiz.subject}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex items-center gap-2 border-t border-indigo-400/15 pt-4">
                      <Link
                        href={`/quiz/${quiz.id}`}
                        className="flex-1 rounded-xl bg-sky-600 px-4 py-2.5 text-center text-xs font-extrabold text-white shadow-sm hover:bg-sky-500"
                      >
                        ▶ Bắt đầu luyện tập
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteLocal(quiz.id, quiz.title)}
                        aria-label={`Xóa ${quiz.title}`}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                          isNight
                            ? 'border-rose-400/40 text-rose-300 hover:bg-rose-500/20'
                            : 'border-rose-200 text-rose-700 hover:bg-rose-50'
                        }`}
                      >
                        🗑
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