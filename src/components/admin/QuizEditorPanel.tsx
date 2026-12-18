'use client';

import { useState } from 'react';
import {
  normalizeQuestion,
  QuestionType,
  QuizQuestion,
  QuizRecord,
} from '@/lib/quiz-types';

interface Props {
  quiz: QuizRecord;
  onClose: () => void;
  onSaved: (updated: QuizRecord) => void;
}

const TYPE_LABELS: Record<QuestionType, string> = {
  single: '1 đáp án (A/B/C/D)',
  multiple: 'Nhiều đáp án',
  true_false: 'Đúng / Sai',
  matching: 'Ghép nối',
  drag_fill: 'Điền khuyết',
  essay: 'Tự luận',
};

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export function QuizEditorPanel({ quiz, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(quiz.title);
  const [description, setDescription] = useState(quiz.description ?? '');
  const [classTarget, setClassTarget] = useState(quiz.class_target ?? '');
  const [isPublished, setIsPublished] = useState(quiz.is_published);
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    (quiz.questions ?? []).map(normalizeQuestion)
  );
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  const activeQuestion = questions[activeIndex] ?? null;

  const updateQuestion = (idx: number, patch: Partial<QuizQuestion>) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? normalizeQuestion({ ...q, ...patch }) : q))
    );
  };

  const changeQuestionType = (idx: number, nextType: QuestionType) => {
    const current = questions[idx];
    const base: QuizQuestion = {
      type: nextType,
      question: current?.question ?? '',
      explanation: current?.explanation ?? '',
    };

    if (nextType === 'single') {
      base.options = current?.options?.length === 4 ? current.options : ['', '', '', ''];
      base.correctIndex = 0;
    } else if (nextType === 'multiple') {
      base.options = current?.options?.length === 4 ? current.options : ['', '', '', ''];
      base.correctIndices = [0];
    } else if (nextType === 'true_false') {
      base.correctBool = true;
    } else if (nextType === 'matching') {
      base.pairs =
        current?.pairs && current.pairs.length >= 2
          ? current.pairs
          : [
              { left: '', right: '' },
              { left: '', right: '' },
            ];
    } else if (nextType === 'drag_fill') {
      base.question = current?.question?.includes('___')
        ? current.question
        : `${current?.question || 'Điền từ'} ___`;
      base.blanks = [''];
      base.distractors = [];
    } else if (nextType === 'essay') {
      base.acceptedAnswers = [''];
      base.suggestionsPool = [''];
      base.hint = 'Nhập câu trả lời...';
    }

    setQuestions((prev) => prev.map((q, i) => (i === idx ? normalizeQuestion(base) : q)));
  };

  const addQuestion = (type: QuestionType = 'single') => {
    const newQ = normalizeQuestion({
      type,
      question: '',
      options: ['', '', '', ''],
      correctIndex: 0,
    });
    setQuestions((prev) => {
      const next = [...prev, newQ];
      setActiveIndex(next.length - 1);
      return next;
    });
  };

  const removeQuestion = (idx: number) => {
    setQuestions((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setActiveIndex((cur) => Math.max(0, Math.min(cur, next.length - 1)));
      return next;
    });
  };

  const handleSave = async () => {
    if (!title.trim()) {
      alert('Vui lòng nhập tên bộ đề.');
      return;
    }
    setSaving(true);
    const cleaned = questions.map(normalizeQuestion);
    const payload: QuizRecord = {
      ...quiz,
      title: title.trim(),
      description: description.trim(),
      class_target: classTarget.trim(),
      is_published: isPublished,
      questions: cleaned,
    };
    onSaved(payload);
    setSaving(false);
  };

  return (
    <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Chi tiết & Chỉnh sửa bộ câu hỏi</h2>
          <p className="text-xs text-slate-500">
            Bấm từng câu ở danh sách bên trái để xem và điều chỉnh đáp án, dạng câu hỏi.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            {saving ? 'Đang lưu...' : 'Lưu bộ câu hỏi'}
          </button>
        </div>
      </div>

      {/* Thông tin bộ đề */}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tên bộ đề *"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          value={classTarget}
          onChange={(e) => setClassTarget(e.target.value)}
          placeholder="Lớp áp dụng (VD: 3A1)"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />
          <span>Mở cho học sinh ôn tập</span>
        </label>
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Mô tả ngắn bộ đề"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-3"
        />
      </div>

      {/* Danh sách câu hỏi + Chi tiết câu đang chọn */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-500">
              Danh sách câu ({questions.length})
            </span>
            <button
              type="button"
              onClick={() => addQuestion('single')}
              className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              + Thêm câu
            </button>
          </div>

          <div className="max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
            {questions.map((q, idx) => (
              <div
                key={idx}
                onClick={() => setActiveIndex(idx)}
                className={`flex cursor-pointer items-start justify-between gap-2 rounded-xl border p-3 text-xs transition ${
                  idx === activeIndex
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold">
                    Câu {idx + 1}{' '}
                    <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {TYPE_LABELS[q.type]}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-slate-600">
                    {q.question || '(Chưa nhập nội dung)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeQuestion(idx);
                  }}
                  className="rounded px-1.5 py-0.5 text-rose-600 hover:bg-rose-100"
                  title="Xóa câu hỏi"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8">
          {!activeQuestion ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              Chưa có câu hỏi nào. Bấm <strong>+ Thêm câu</strong> để tạo.
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-800">
                  Đang sửa Câu {activeIndex + 1}
                </span>
                <select
                  value={activeQuestion.type}
                  onChange={(e) =>
                    changeQuestionType(activeIndex, e.target.value as QuestionType)
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  {(Object.keys(TYPE_LABELS) as QuestionType[]).map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Nội dung câu hỏi
                </label>
                <textarea
                  rows={2}
                  value={activeQuestion.question}
                  onChange={(e) => updateQuestion(activeIndex, { question: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm"
                />
              </div>

              {/* Đáp án theo từng dạng */}
              {activeQuestion.type === 'single' && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-600">
                    Phương án & Đáp án đúng (chọn radio):
                  </div>
                  {(activeQuestion.options ?? ['', '', '', '']).map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`single-correct-${activeIndex}`}
                        checked={activeQuestion.correctIndex === oIdx}
                        onChange={() => updateQuestion(activeIndex, { correctIndex: oIdx })}
                      />
                      <span className="w-6 text-xs font-bold text-slate-500">
                        {OPTION_LABELS[oIdx]}
                      </span>
                      <input
                        value={opt}
                        onChange={(e) => {
                          const nextOpts = [...(activeQuestion.options ?? ['', '', '', ''])];
                          nextOpts[oIdx] = e.target.value;
                          updateQuestion(activeIndex, { options: nextOpts });
                        }}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                </div>
              )}

              {activeQuestion.type === 'multiple' && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-600">
                    Phương án & Các đáp án đúng (tích chọn):
                  </div>
                  {(activeQuestion.options ?? ['', '', '', '']).map((opt, oIdx) => {
                    const checked = (activeQuestion.correctIndices ?? []).includes(oIdx);
                    return (
                      <div key={oIdx} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const cur = activeQuestion.correctIndices ?? [];
                            const next = checked
                              ? cur.filter((i) => i !== oIdx)
                              : [...cur, oIdx].sort();
                            updateQuestion(activeIndex, {
                              correctIndices: next.length ? next : [oIdx],
                            });
                          }}
                        />
                        <span className="w-6 text-xs font-bold text-slate-500">
                          {OPTION_LABELS[oIdx]}
                        </span>
                        <input
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = [...(activeQuestion.options ?? ['', '', '', ''])];
                            nextOpts[oIdx] = e.target.value;
                            updateQuestion(activeIndex, { options: nextOpts });
                          }}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {activeQuestion.type === 'true_false' && (
                <div className="flex gap-4">
                  {[
                    { label: 'Đúng', val: true },
                    { label: 'Sai', val: false },
                  ].map((item) => (
                    <label
                      key={String(item.val)}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm"
                    >
                      <input
                        type="radio"
                        checked={activeQuestion.correctBool === item.val}
                        onChange={() => updateQuestion(activeIndex, { correctBool: item.val })}
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              )}

              {activeQuestion.type === 'matching' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600">Các cặp ghép nối</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(activeIndex, {
                          pairs: [...(activeQuestion.pairs ?? []), { left: '', right: '' }],
                        })
                      }
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      + Thêm cặp
                    </button>
                  </div>
                  {(activeQuestion.pairs ?? []).map((p, pIdx) => (
                    <div key={pIdx} className="grid gap-2 sm:grid-cols-2">
                      <input
                        value={p.left}
                        placeholder="Vế trái"
                        onChange={(e) => {
                          const next = [...(activeQuestion.pairs ?? [])];
                          next[pIdx] = { ...next[pIdx], left: e.target.value };
                          updateQuestion(activeIndex, { pairs: next });
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                      <input
                        value={p.right}
                        placeholder="Vế phải"
                        onChange={(e) => {
                          const next = [...(activeQuestion.pairs ?? [])];
                          next[pIdx] = { ...next[pIdx], right: e.target.value };
                          updateQuestion(activeIndex, { pairs: next });
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                </div>
              )}

              {activeQuestion.type === 'drag_fill' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Đáp án chỗ trống (phân tách bằng dấu phẩy)
                    </label>
                    <input
                      value={(activeQuestion.blanks ?? []).join(', ')}
                      onChange={(e) =>
                        updateQuestion(activeIndex, {
                          blanks: e.target.value.split(',').map((s) => s.trim()),
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Từ gây nhiễu (phân tách bằng dấu phẩy)
                    </label>
                    <input
                      value={(activeQuestion.distractors ?? []).join(', ')}
                      onChange={(e) =>
                        updateQuestion(activeIndex, {
                          distractors: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              {activeQuestion.type === 'essay' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Đáp án chấp nhận (phân tách bằng dấu phẩy)
                    </label>
                    <input
                      value={(activeQuestion.acceptedAnswers ?? []).join(', ')}
                      onChange={(e) =>
                        updateQuestion(activeIndex, {
                          acceptedAnswers: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Gợi ý tự động (phân tách bằng dấu phẩy)
                    </label>
                    <input
                      value={(activeQuestion.suggestionsPool ?? []).join(', ')}
                      onChange={(e) =>
                        updateQuestion(activeIndex, {
                          suggestionsPool: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Giải thích đáp án (hiện khi học sinh ôn tập)
                </label>
                <input
                  value={activeQuestion.explanation ?? ''}
                  onChange={(e) => updateQuestion(activeIndex, { explanation: e.target.value })}
                  placeholder="Tùy chọn..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}