'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { QuizQuestion, QuizRecord } from '@/lib/quiz-types';
import { QuizEditorPanel } from '@/components/admin/QuizEditorPanel';
import { AdminAccountButtons } from '@/components/admin/AdminAccountButtons';
const SAMPLE_QUIZ_JSON = {
  title: 'Bộ đề mẫu Tin học & Tiếng Việt Tiểu học',
  description: 'File JSON mẫu gồm trắc nghiệm, đúng/sai, ghép nối, điền khuyết và tự luận.',
  class_target: '3A1',
  time_limit: 15,
  is_published: true,
  questions: [
    {
      type: 'single',
      question: 'Thiết bị nào dùng để nhập văn bản vào máy tính?',
      options: ['Bàn phím', 'Màn hình', 'Loa', 'Máy in'],
      correctIndex: 0,
      explanation: 'Bàn phím dùng để gõ chữ và nhập dữ liệu.',
    },
    {
      type: 'multiple',
      question: 'Những thiết bị nào là thiết bị xuất?',
      options: ['Màn hình', 'Chuột', 'Máy in', 'Bàn phím'],
      correctIndices: [0, 2],
      explanation: 'Màn hình và máy in xuất thông tin ra bên ngoài.',
    },
    {
      type: 'true_false',
      question: 'Nên ngồi thẳng lưng và giữ khoảng cách hợp lý khi dùng máy tính.',
      correctBool: true,
      explanation: 'Tư thế đúng giúp bảo vệ mắt và cột sống.',
    },
    {
      type: 'matching',
      question: 'Ghép thiết bị với chức năng tương ứng.',
      pairs: [
        { left: 'Chuột', right: 'Di chuyển con trỏ' },
        { left: 'Tai nghe', right: 'Nghe âm thanh' },
      ],
    },
    {
      type: 'drag_fill',
      question: 'Nhấn ___ để lưu tệp và ___ để sao chép.',
      blanks: ['Ctrl + S', 'Ctrl + C'],
      distractors: ['Alt + F4', 'Ctrl + Z'],
    },
    {
      type: 'essay',
      question: 'Từ khóa chỉ phần mềm điều khiển máy tính là gì?',
      hint: 'Gợi ý: hệ điều hành',
      acceptedAnswers: ['Hệ điều hành', 'Operating System'],
    },
  ],
};

function normalizeImportedQuiz(raw: unknown, fileName: string): QuizRecord {
  const source =
    raw && typeof raw === 'object' && 'quiz' in raw && (raw as { quiz?: unknown }).quiz
      ? (raw as { quiz: Record<string, unknown> }).quiz
      : (raw as Record<string, unknown>);

  if (!source || typeof source !== 'object') {
    throw new Error('Nội dung JSON không phải là đối tượng bộ đề hợp lệ.');
  }

  const rawQuestions = Array.isArray(source.questions) ? source.questions : [];
  if (rawQuestions.length === 0) {
    throw new Error('File JSON cần có ít nhất 1 câu hỏi trong mảng "questions".');
  }

  const fallbackTitle = fileName.replace(/\.json$/i, '').trim() || 'Bộ đề nhập từ JSON';
  const questions = rawQuestions as QuizQuestion[];

  return {
    id: `quiz-${Date.now()}`,
    title: typeof source.title === 'string' && source.title.trim() ? source.title.trim() : fallbackTitle,
    description: typeof source.description === 'string' ? source.description : '',
    class_target: typeof source.class_target === 'string' ? source.class_target : '',
    time_limit: typeof source.time_limit === 'number' && Number.isFinite(source.time_limit) ? source.time_limit : 0,
    is_published: typeof source.is_published === 'boolean' ? source.is_published : true,
    questions,
  };
}

export default function AdminQuizzesPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [editingQuiz, setEditingQuiz] = useState<QuizRecord | null>(null);
  const [viewingQuizId, setViewingQuizId] = useState<string | null>(null);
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

  const handleDownloadSampleJson = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_QUIZ_JSON, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mau-bo-cau-hoi.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedQuiz = normalizeImportedQuiz(parsed, file.name);
      setViewingQuizId(null);
      setEditingQuiz(importedQuiz);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể đọc file JSON.';
      alert(`Import JSON thất bại: ${message}`);
    }
  };

  const createNewQuiz = () => {
    setViewingQuizId(null);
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
    setViewingQuizId(null);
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
    if (viewingQuizId === quiz.id) setViewingQuizId(null);
    await loadQuizzes();
  };

  const togglePublish = async (q: QuizRecord) => {
    await supabase.from('quizzes').update({ is_published: !q.is_published }).eq('id', q.id);
    await loadQuizzes();
  };

  const visibleQuizzes = useMemo(() => {
    if (!viewingQuizId) return quizzes;
    return quizzes.filter((q) => q.id === viewingQuizId);
  }, [quizzes, viewingQuizId]);

  const isCreatingOrEditing = Boolean(editingQuiz);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản trị bộ câu hỏi</h1>
          <p className="text-sm text-slate-500">
            Xem danh sách câu hỏi, kiểm tra/sửa đáp án, đổi dạng câu hỏi hoặc xóa bộ đề.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJsonChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-lg border border-sky-300 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-900 hover:bg-sky-100"
          >
            ↑ Import JSON
          </button>
          <button
            type="button"
            onClick={handleDownloadSampleJson}
            className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
          >
            ↓ Tải file JSON mẫu
          </button>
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
            Phổ điểm &amp; Theo dõi
          </Link>
          <Link href="/" className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
            Trang học sinh
          </Link>
          <AdminAccountButtons />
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

      {!isCreatingOrEditing && (
        <>
          {viewingQuizId && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-2.5 text-sm text-indigo-950">
              <span>Đang chỉ hiển thị 1 bộ đề được chọn.</span>
              <button
                type="button"
                onClick={() => setViewingQuizId(null)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                ← Hiện tất cả bộ đề
              </button>
            </div>
          )}

          {loading ? (
            <p className="text-sm text-slate-500">Đang tải danh sách bộ đề...</p>
          ) : visibleQuizzes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              Chưa có bộ đề nào. Bấm <strong>+ Tạo bộ đề mới</strong> hoặc <strong>Import JSON</strong> để bắt đầu.
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleQuizzes.map((q) => {
                const isViewingThis = viewingQuizId === q.id;
                return (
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
                        onClick={() => setViewingQuizId(isViewingThis ? null : q.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          isViewingThis
                            ? 'bg-sky-600 text-white hover:bg-sky-500'
                            : 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                        }`}
                      >
                        {isViewingThis ? 'Hiện tất cả' : 'Xem'}
                      </button>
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
                );
              })}
            </div>
          )}
        </>
      )}
    </main>
  );
}