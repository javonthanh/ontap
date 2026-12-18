'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { QuizRecord } from '@/lib/quiz-types';

export default function StudentHomePage() {
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('quizzes')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false });
      setQuizzes((data as QuizRecord[]) ?? []);
      setLoading(false);
    })();
  }, []);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ôn Tập Kiểm Tra</h1>
          <p className="text-sm text-slate-600">Chọn bộ đề để bắt đầu làm bài và ghi nhận kết quả.</p>
        </div>
        <Link
          href="/admin"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Quản trị / Thống kê
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Đang tải bộ đề...</p>
      ) : quizzes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
          Chưa có bộ đề nào được mở.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((q) => (
            <div key={q.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs text-slate-500">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">
                    {q.questions?.length ?? 0} câu
                  </span>
                  {q.class_target && <span>Lớp: {q.class_target}</span>}
                </div>
                <h2 className="text-lg font-semibold text-slate-900">{q.title}</h2>
                {q.description && <p className="mt-1 text-sm text-slate-600">{q.description}</p>}
              </div>
              <Link
                href={`/quiz/${q.id}`}
                className="mt-5 inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Bắt đầu ôn tập
              </Link>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}