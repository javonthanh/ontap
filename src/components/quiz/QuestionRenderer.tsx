'use client';

import { QuizQuestion } from '@/lib/quiz-types';

interface Props {
  question: QuizQuestion;
  index: number;
  value: unknown;
  onChange: (val: unknown) => void;
  showAnswer?: boolean;
}

const LABELS = ['A', 'B', 'C', 'D'];

export function QuestionRenderer({ question, index, value, onChange, showAnswer }: Props) {
  if (question.type === 'single') {
    const selected = typeof value === 'number' ? value : null;
    return (
      <div className="space-y-2.5">
        {(question.options ?? []).map((opt, idx) => {
          const isPicked = selected === idx;
          const isRight = showAnswer && question.correctIndex === idx;
          return (
            <button
              key={idx}
              type="button"
              disabled={showAnswer}
              onClick={() => onChange(idx)}
              className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm transition ${
                isRight
                  ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-900'
                  : isPicked
                  ? 'border-indigo-600 bg-indigo-50 font-medium text-indigo-900'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-bold">
                {LABELS[idx]}
              </span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    );
  }

  if (question.type === 'multiple') {
    const selected = Array.isArray(value) ? (value as number[]) : [];
    const toggle = (idx: number) => {
      const next = selected.includes(idx) ? selected.filter((i) => i !== idx) : [...selected, idx];
      onChange(next.sort());
    };
    return (
      <div className="space-y-2.5">
        {(question.options ?? []).map((opt, idx) => {
          const isPicked = selected.includes(idx);
          const isRight = showAnswer && (question.correctIndices ?? []).includes(idx);
          return (
            <button
              key={idx}
              type="button"
              disabled={showAnswer}
              onClick={() => toggle(idx)}
              className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-sm ${
                isRight
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                  : isPicked
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <input type="checkbox" readOnly checked={isPicked} className="h-4 w-4" />
              <span className="font-bold">{LABELS[idx]}.</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    );
  }

  if (question.type === 'true_false') {
    const selected = typeof value === 'boolean' ? value : null;
    return (
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Đúng', val: true },
          { label: 'Sai', val: false },
        ].map((item) => (
          <button
            key={String(item.val)}
            type="button"
            disabled={showAnswer}
            onClick={() => onChange(item.val)}
            className={`rounded-xl border p-4 text-center font-semibold ${
              showAnswer && question.correctBool === item.val
                ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                : selected === item.val
                ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                : 'border-slate-200 bg-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    );
  }

  if (question.type === 'matching') {
    const pairs = question.pairs ?? [];
    const mapVal = (value && typeof value === 'object' ? value : {}) as Record<number, string>;
    const rightOptions = pairs.map((p) => p.right);
    return (
      <div className="space-y-3">
        {pairs.map((pair, idx) => (
          <div key={idx} className="grid items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2">
            <div className="text-sm font-medium text-slate-800">
              {index + 1}.{idx + 1} {pair.left}
            </div>
            <select
              disabled={showAnswer}
              value={mapVal[idx] ?? ''}
              onChange={(e) => onChange({ ...mapVal, [idx]: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">-- Chọn đáp án ghép --</option>
              {rightOptions.map((r, rIdx) => (
                <option key={rIdx} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    );
  }

  if (question.type === 'drag_fill') {
    const blanks = question.blanks ?? [];
    const answers = Array.isArray(value) ? (value as string[]) : Array(blanks.length).fill('');
    const pool = [...new Set([...blanks, ...(question.distractors ?? [])])];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {blanks.map((_, bIdx) => (
            <input
              key={bIdx}
              type="text"
              disabled={showAnswer}
              value={answers[bIdx] ?? ''}
              onChange={(e) => {
                const next = [...answers];
                next[bIdx] = e.target.value;
                onChange(next);
              }}
              placeholder={`Chỗ trống ${bIdx + 1}`}
              className="min-w-[160px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          ))}
        </div>
        {!showAnswer && pool.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {pool.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => {
                  const emptyIdx = answers.findIndex((a) => !a.trim());
                  const target = emptyIdx === -1 ? 0 : emptyIdx;
                  const next = [...answers];
                  next[target] = word;
                  onChange(next);
                }}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
              >
                + {word}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <input
      type="text"
      disabled={showAnswer}
      value={typeof value === 'string' ? value : ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={question.hint ?? 'Nhập câu trả lời...'}
      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
    />
  );
}