'use client';

import { ScoreBucket } from '@/lib/score-utils';

interface Props {
  buckets: ScoreBucket[];
  selectedBucket: string | null;
  onSelectBucket: (label: string | null) => void;
}

export function ScoreDistribution({ buckets, selectedBucket, onSelectBucket }: Props) {
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800">Phổ điểm bộ đề (Thang 10)</h3>
        {selectedBucket && (
          <button
            type="button"
            onClick={() => onSelectBucket(null)}
            className="text-xs font-medium text-indigo-600 hover:underline"
          >
            Bỏ lọc khoảng điểm
          </button>
        )}
      </div>

      <div className="grid grid-cols-5 items-end gap-3 pt-4">
        {buckets.map((b) => {
          const heightPct = Math.round((b.count / maxCount) * 100);
          const active = selectedBucket === b.label;
          return (
            <button
              key={b.label}
              type="button"
              onClick={() => onSelectBucket(active ? null : b.label)}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="text-xs font-semibold text-slate-700">
                {b.count} ({b.percent}%)
              </span>
              <div className="flex h-36 w-full items-end rounded-t-lg bg-slate-100 p-1">
                <div
                  style={{ height: `${b.count ? Math.max(heightPct, 10) : 0}%` }}
                  className={`w-full rounded-t-md transition-all ${
                    active ? 'bg-amber-500' : 'bg-indigo-600'
                  }`}
                />
              </div>
              <span className="text-xs text-slate-600">{b.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}