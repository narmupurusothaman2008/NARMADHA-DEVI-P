import React, { useState } from 'react';
import type { DailyTrendPoint } from '../shared/types';

export function DailyTrendChart({
  data,
  height = 220,
}: {
  data: DailyTrendPoint[];
  height?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-52 border border-dashed border-slate-200 rounded-lg bg-slate-50/50 text-center px-4">
        <p className="text-sm font-medium text-slate-600">No daily attendance sessions recorded yet</p>
        <p className="text-xs text-slate-500 mt-1">
          Attendance trends will render automatically once class attendance is marked.
        </p>
      </div>
    );
  }

  const recent = data.slice(-14);
  const maxTotal = Math.max(...recent.map((d) => d.total), 1);
  const hovered = hoveredIdx !== null ? recent[hoveredIdx] : null;

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3 text-xs text-slate-500">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#1E3A8A]" />
            Present
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
            Absent
          </span>
        </div>
        {hovered ? (
          <span className="font-mono-tabular text-slate-700 font-medium">
            {hovered.date}: {hovered.present} Present / {hovered.absent} Absent ({hovered.percentage.toFixed(1)}%)
          </span>
        ) : (
          <span>Last {recent.length} marked session{recent.length > 1 ? 's' : ''}</span>
        )}
      </div>

      <div
        className="flex items-end gap-2 border-b border-slate-200 pb-2 pt-4 px-1"
        style={{ height: `${height}px` }}
      >
        {recent.map((point, idx) => {
          const presentHeight = Math.round((point.present / maxTotal) * (height - 56));
          const absentHeight = Math.round((point.absent / maxTotal) * (height - 56));
          const shortDate = point.date.slice(5);
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={point.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex-1 min-w-[20px] flex flex-col items-center justify-end h-full group cursor-default"
            >
              <span
                className={`text-[11px] font-mono-tabular mb-1 transition-colors ${
                  isHovered ? 'text-[#0F294A] font-semibold' : 'text-slate-400'
                }`}
              >
                {Math.round(point.percentage)}%
              </span>
              <div className="w-full max-w-[34px] flex flex-col-reverse rounded-t overflow-hidden bg-slate-100">
                <div
                  className={`w-full transition-opacity ${
                    isHovered ? 'bg-[#1D4ED8]' : 'bg-[#1E3A8A]'
                  }`}
                  style={{ height: `${Math.max(presentHeight, point.present > 0 ? 4 : 0)}px` }}
                />
                <div
                  className={`w-full transition-opacity ${
                    isHovered ? 'bg-rose-600' : 'bg-rose-500'
                  }`}
                  style={{ height: `${Math.max(absentHeight, point.absent > 0 ? 4 : 0)}px` }}
                />
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-500 mt-1.5 whitespace-nowrap">
                {shortDate}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EligibilityDonutChart({
  eligibleCount,
  belowCount,
  pendingCount,
  threshold = 80,
}: {
  eligibleCount: number;
  belowCount: number;
  pendingCount: number;
  threshold?: number;
}) {
  const total = eligibleCount + belowCount + pendingCount;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const eligibleLen = total > 0 ? (eligibleCount / total) * circumference : 0;
  const belowLen = total > 0 ? (belowCount / total) * circumference : 0;
  const pendingLen = total > 0 ? (pendingCount / total) * circumference : 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90">
          <circle
            cx="66"
            cy="66"
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth="16"
          />
          {total > 0 && (
            <>
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="#16A34A"
                strokeWidth="16"
                strokeDasharray={`${eligibleLen} ${circumference}`}
                strokeDashoffset={0}
              />
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="#DC2626"
                strokeWidth="16"
                strokeDasharray={`${belowLen} ${circumference}`}
                strokeDashoffset={-eligibleLen}
              />
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="16"
                strokeDasharray={`${pendingLen} ${circumference}`}
                strokeDashoffset={-(eligibleLen + belowLen)}
              />
            </>
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold font-mono-tabular text-slate-900">{total}</span>
          <span className="text-[11px] text-slate-500">Students</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5 text-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="inline-flex items-center gap-2 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#16A34A]" />
            Eligible ({threshold}% &amp; Above)
          </span>
          <span className="font-mono-tabular font-semibold text-slate-900">{eligibleCount}</span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="inline-flex items-center gap-2 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#DC2626]" />
            Shortage (Below {threshold}%)
          </span>
          <span className="font-mono-tabular font-semibold text-rose-600">{belowCount}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-slate-700">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-400" />
            Pending (No Attendance Yet)
          </span>
          <span className="font-mono-tabular font-semibold text-slate-600">{pendingCount}</span>
        </div>
      </div>
    </div>
  );
}

export function StudentMonthlyChart({
  data,
}: {
  data: { month: string; present: number; absent: number; total: number; percentage: number }[];
}) {
  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-44 border border-dashed border-slate-200 rounded-lg bg-slate-50/50 text-center px-4">
        <p className="text-sm font-medium text-slate-600">No monthly attendance records yet</p>
        <p className="text-xs text-slate-500 mt-1">
          Your monthly breakdown will appear here as classes are recorded.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((m) => (
        <div key={m.month} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono-tabular font-medium text-slate-700">{m.month}</span>
            <span className="font-mono-tabular text-slate-600">
              {m.present}/{m.total} days ·{' '}
              <span className={m.percentage < 80 ? 'text-rose-600 font-semibold' : 'text-emerald-700 font-semibold'}>
                {m.percentage.toFixed(1)}%
              </span>
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
            <div
              className={m.percentage < 80 ? 'bg-rose-500 h-full' : 'bg-[#1E3A8A] h-full'}
              style={{ width: `${Math.min(m.percentage, 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
