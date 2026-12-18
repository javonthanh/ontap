'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { QuizRecord } from '@/lib/quiz-types';
import { QuizEditorPanel } from '@/components/admin/QuizEditorPanel';

export default function AdminQuizzesPage() {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [editingQuiz, setEditingQuiz] = useState<QuizRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const loadQuizzes = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      router.replace('/admin/login');
      return;
    }
    const { data } = await supabase
      .from('quizzes')
      .select('*')
      .order('created_at', { ascending: false });
    setQuizzes((data as QuizRecord[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadQuizzes();
  }, []);

  const createNewQuiz = () => {
    setEditingQuiz({
      id: `quiz-${Date.now()}`,
      title: '',
      description: '',
      class_target: '',
      time_limit: 0,
      is_published: true,
      questions: [
        { type: 'single', question: '', options: ['', '', '', ''], correctIndex: 0 },
      ],
    });
  };

  const handleSaveQuiz = async (updated: QuizRecord) => {
    const { error } = await supabase.from('quizzes').upsert({
      id: updated.id,
      title: updated.title,
      description: updated.description ?? '',
      class_target: updated.class_target ?? '',
      time_limit: updated.time_limit ?? 0,
      is_published: updated.is_published,
      questions: updated.questions,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      alert(`Lưu thất bại: ${error.message}`);
      return;
    }
    setEditingQuiz(null);
    await loadQuizzes();
  };

  const handleDeleteQuiz = async (quiz: QuizRecord) => {
    if (!confirm(`Xóa bộ đề "${quiz.title}"? Toàn bộ lượt làm liên quan cũng sẽ bị xóa.`)) return;
    const { error } = await supabase.from('quizzes').delete().eq('id', quiz.id);
    if (error) {
      alert(`Xóa thất bại: ${error.message}`);
      return;
    }
    if (editingQuiz?.id === quiz.id) setEditingQuiz(null);
    await loadQuizzes();
  };

  const togglePublish = async (q: QuizRecord) => {
    await supabase.from('quizzes').update({ is_published: !q.is_published }).eq('id', q.id);
    await loadQuizzes();
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản trị bộ câu hỏi</h1>
          <p className="text-sm text-slate-500">
            Xem danh sách câu hỏi, kiểm tra/sửa đáp án, đổi dạng câu hỏi hoặc xóa bộ đề.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={createNewQuiz}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            + Tạo bộ đề mới
          </button>
          <Link
            href="/admin/analytics"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Phổ điểm & Theo dõi
          </Link>
          <Link href="/" className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
            Trang học sinh
          </Link>
        </div>
      </div>

      {editingQuiz && (
        <QuizEditorPanel
          key={editingQuiz.id}
          quiz={editingQuiz}
          onClose={() => setEditingQuiz(null)}
          onSaved={handleSaveQuiz}
        />
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Đang tải danh sách bộ đề...</p>
      ) : quizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Chưa có bộ đề nào. Bấm <strong>+ Tạo bộ đề mới</strong> để bắt đầu.
        </div>
      ) : (
        <div className="space-y-2.5">
          {quizzes.map((q) => (
            <div
              key={q.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div>
                <div className="font-semibold text-slate-900">{q.title}</div>
                <div className="text-xs text-slate-500">
                  {q.questions?.length ?? 0} câu • {q.class_target || 'Mọi lớp'}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingQuiz(q)}
                  className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Xem / Sửa câu hỏi
                </button>
                <button
                  type="button"
                  onClick={() => togglePublish(q)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    q.is_published
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {q.is_published ? 'Đang mở' : 'Đang ẩn'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteQuiz(q)}
                  className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Xóa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}