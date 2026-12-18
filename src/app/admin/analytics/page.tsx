'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { QuizAttempt, QuizRecord } from '@/lib/quiz-types';
import {
  AggregateMode,
  aggregateAttemptsByStudent,
  buildScoreDistribution,
} from '@/lib/score-utils';
import { ScoreDistribution } from '@/components/admin/ScoreDistribution';

export default function AdminAnalyticsPage() {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState('ALL');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [mode, setMode] = useState<AggregateMode>('best');
  const [selectedBucket, setSelectedBucket] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        router.replace('/admin/login');
        return;
      }
      const [{ data: qData }, { data: aData }] = await Promise.all([
        supabase.from('quizzes').select('id,title,class_target'),
        supabase.from('quiz_attempts').select('*').order('started_at', { ascending: false }),
      ]);
      setQuizzes((qData as QuizRecord[]) ?? []);
      setAttempts((aData as QuizAttempt[]) ?? []);
    })();
  }, [router]);

  const classes = useMemo(
    () => [...new Set(attempts.map((a) => a.class_name).filter(Boolean))],
    [attempts]
  );

  const inProgressCount = useMemo(
    () =>
      attempts.filter(
        (a) =>
          a.status === 'in_progress' &&
          (selectedQuizId === 'ALL' || a.quiz_id === selectedQuizId) &&
          (selectedClass === 'ALL' || a.class_name === selectedClass)
      ).length,
    [attempts, selectedQuizId, selectedClass]
  );

  const filteredCompleted = useMemo(() => {
    const scoped = attempts.filter(
      (a) =>
        (selectedQuizId === 'ALL' || a.quiz_id === selectedQuizId) &&
        (selectedClass === 'ALL' || a.class_name === selectedClass)
    );
    return aggregateAttemptsByStudent(scoped, mode);
  }, [attempts, selectedQuizId, selectedClass, mode]);

  const buckets = useMemo(() => buildScoreDistribution(filteredCompleted), [filteredCompleted]);

  const visibleRows = useMemo(() => {
    if (!selectedBucket) return filteredCompleted;
    const match = buckets.find((b) => b.label === selectedBucket);
    if (!match) return filteredCompleted;
    return filteredCompleted.filter((a) => {
      const s = Number(a.score_10);
      return s >= match.min && s <= match.max;
    });
  }, [filteredCompleted, selectedBucket, buckets]);

  const avgScore = filteredCompleted.length
    ? (
        filteredCompleted.reduce((sum, a) => sum + Number(a.score_10), 0) / filteredCompleted.length
      ).toFixed(2)
    : '0.00';

  const passRate = filteredCompleted.length
    ? Math.round(
        (filteredCompleted.filter((a) => Number(a.score_10) >= 5).length / filteredCompleted.length) *
          100
      )
    : 0;

  const exportCsv = () => {
    const header = 'Ho ten,Lop,Bo de,Diem (thang 10),So cau dung,Tong cau,Thoi gian (s)';
    const rows = visibleRows.map((r) =>
      [
        `"${r.student_name}"`,
        `"${r.class_name}"`,
        `"${r.quiz_title}"`,
        r.score_10,
        r.correct_count,
        r.total_questions,
        r.duration_seconds,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ket_qua_on_tap.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Theo dõi & Phổ điểm theo bộ đề</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Xuất CSV
          </button>
          <Link href="/admin" className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
            Bộ câu hỏi
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          value={selectedQuizId}
          onChange={(e) => setSelectedQuizId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">Tất cả bộ đề</option>
          {quizzes.map((q) => (
            <option key={q.id} value={q.id}>
              {q.title}
            </option>
          ))}
        </select>

        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">Tất cả lớp</option>
          {classes.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as AggregateMode)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="best">Điểm cao nhất mỗi học sinh</option>
          <option value="latest">Lần làm mới nhất</option>
          <option value="all">Tất cả lượt đã nộp</option>
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Đã hoàn thành</div>
          <div className="mt-1 text-2xl font-bold">{filteredCompleted.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Đang làm dở</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">{inProgressCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Điểm trung bình</div>
          <div className="mt-1 text-2xl font-bold text-indigo-600">{avgScore}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Tỷ lệ đạt (≥ 5.0)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-600">{passRate}%</div>
        </div>
      </div>

      <ScoreDistribution
        buckets={buckets}
        selectedBucket={selectedBucket}
        onSelectBucket={setSelectedBucket}
      />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="p-3">Học sinh</th>
              <th className="p-3">Lớp</th>
              <th className="p-3">Bộ đề</th>
              <th className="p-3">Điểm</th>
              <th className="p-3">Đúng/Tổng</th>
              <th className="p-3">Thời gian</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visibleRows.map((row) => (
              <tr key={row.id}>
                <td className="p-3 font-medium">{row.student_name}</td>
                <td className="p-3">{row.class_name || '—'}</td>
                <td className="p-3">{row.quiz_title}</td>
                <td className="p-3 font-bold text-indigo-600">{row.score_10}</td>
                <td className="p-3">
                  {row.correct_count}/{row.total_questions}
                </td>
                <td className="p-3">{row.duration_seconds}s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}