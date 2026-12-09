import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { StudentRecord } from '../shared/types';

export function CollegeEmblem({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="8" fill="#0F294A" />
      <path
        d="M20 7L31 11.5V20.5C31 26.8 26.3 31.7 20 33.5C13.7 31.7 9 26.8 9 20.5V11.5L20 7Z"
        stroke="#60A5FA"
        strokeWidth="1.75"
      />
      <path
        d="M14.5 16.5H25.5M14.5 21H25.5M20 12.5V27.5"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  subtext?: string;
  tone?: 'neutral' | 'navy' | 'green' | 'red';
}) {
  const valueColor =
    tone === 'green'
      ? 'text-emerald-700'
      : tone === 'red'
      ? 'text-rose-600'
      : tone === 'navy'
      ? 'text-[#0F294A]'
      : 'text-slate-900';

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`text-2xl font-bold font-mono-tabular mt-2 ${valueColor}`}>{value}</div>
      {subtext ? <div className="text-xs text-slate-500 mt-1.5">{subtext}</div> : null}
    </div>
  );
}

export function AttendanceStatusBadge({ status }: { status: 'Present' | 'Absent' | string }) {
  if (status === 'Present') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Present
      </span>
    );
  }
  if (status === 'Absent') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        Absent
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Unmarked
    </span>
  );
}

export function EligibilityLabel({
  eligible,
  totalWorkingDays,
}: {
  eligible: boolean | null;
  totalWorkingDays: number;
}) {
  if (totalWorkingDays === 0 || eligible === null) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        No Classes Recorded
      </span>
    );
  }
  if (eligible) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Eligible
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      Not Eligible
    </span>
  );
}

export function ShortageAlertBanner({
  students,
  threshold = 80,
}: {
  students: StudentRecord[];
  threshold?: number;
}) {
  if (students.length === 0) {
    return (
      <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-4 flex items-start gap-3">
        <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-emerald-950">
            All Active Students Meet the {threshold}% Attendance Requirement
          </h3>
          <p className="text-xs text-emerald-800 mt-0.5">
            No students in IT – Second Year – B Section are currently below {threshold}% attendance.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-rose-50/70 border border-rose-200 rounded-lg p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-rose-900">
              Students Below {threshold}% Attendance – Attendance Shortage Alert
            </h3>
            <span className="text-xs font-mono-tabular font-semibold text-rose-700">
              {students.length} Student{students.length > 1 ? 's' : ''} Flagged
            </span>
          </div>
          <p className="text-xs text-rose-800 mt-1">
            The following students currently fall below the {threshold}% minimum attendance requirement and are marked Not Eligible.
          </p>

          <div className="mt-3 overflow-x-auto bg-white border border-rose-200 rounded-md">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-rose-100 bg-rose-50/40 text-xs text-rose-900">
                  <th className="py-2 px-3 font-semibold">Roll Number</th>
                  <th className="py-2 px-3 font-semibold">Student Name</th>
                  <th className="py-2 px-3 font-semibold text-right">Present / Working</th>
                  <th className="py-2 px-3 font-semibold text-right">Attendance %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rose-100">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-rose-50/30">
                    <td className="py-2 px-3 font-mono-tabular text-xs font-semibold text-rose-900">
                      {s.rollNumber}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900">{s.fullName}</td>
                    <td className="py-2 px-3 font-mono-tabular text-xs text-slate-600 text-right">
                      {s.presentDays} / {s.totalWorkingDays}
                    </td>
                    <td className="py-2 px-3 font-mono-tabular text-xs font-bold text-rose-600 text-right">
                      {s.attendancePercentage.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
