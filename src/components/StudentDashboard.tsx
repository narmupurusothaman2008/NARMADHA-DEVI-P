import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileBarChart2,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, ApiError } from '../lib/api';
import { StudentMonthlyChart } from './Charts';
import { AttendanceStatusBadge, EligibilityLabel, StatCard } from './SharedUI';
import { SidebarLayout, type NavItem } from './SidebarLayout';
import type { StudentSelfDashboard } from '../shared/types';

type StudentTab = 'overview' | 'records' | 'report';

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'records', label: 'Attendance Records', icon: ClipboardList },
  { id: 'report', label: 'My Attendance Report', icon: FileBarChart2 },
];

export function StudentDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<StudentTab>('overview');
  const [data, setData] = useState<StudentSelfDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Present' | 'Absent'>('all');

  const loadPersonalAttendance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<StudentSelfDashboard>('/api/student/me');
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load your attendance.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPersonalAttendance();
  }, [loadPersonalAttendance]);

  const filteredRecords = useMemo(() => {
    if (!data) return [];
    return data.records.filter((r) => {
      if (dateFilter && r.attendanceDate !== dateFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return true;
    });
  }, [data, dateFilter, statusFilter]);

  if (!user) return null;

  const pageTitle =
    activeTab === 'overview'
      ? 'Student Attendance Overview'
      : activeTab === 'records'
      ? 'My Attendance Records'
      : 'My Individual Attendance Report';

  const threshold = data?.settings.minAttendanceThreshold ?? 80;
  const student = data?.student;
  const pct = student?.attendancePercentage ?? 0;
  const isShortage = Boolean(student && student.totalWorkingDays > 0 && pct < threshold);

  return (
    <SidebarLayout
      user={user}
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as StudentTab)}
      onLogout={logout}
      pageTitle={pageTitle}
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
          Loading your personal attendance records...
        </div>
      ) : error || !data || !student ? (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-6 text-xs text-rose-700">
          {error || 'Student record not available.'}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Student Profile Header (Strictly View-Only) */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-500">
                {data.settings.collegeName} · View-Only Student Access
              </div>
              <h2 className="text-xl font-bold text-[#0F294A] mt-0.5">{student.fullName}</h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1">
                <span className="font-mono-tabular font-semibold text-[#0F294A]">
                  Roll No: {student.rollNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span>{student.department}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {student.year} – Section {student.section}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-xs text-slate-500">Eligibility Status</div>
                <div className="mt-1">
                  <EligibilityLabel
                    eligible={student.eligible}
                    totalWorkingDays={student.totalWorkingDays}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Shortage or Eligible Banner */}
          {student.totalWorkingDays > 0 && (
            <div
              className={`rounded-lg border p-4 flex items-start gap-3 ${
                isShortage
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              }`}
            >
              {isShortage ? (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              )}
              <div className="text-xs">
                {isShortage ? (
                  <>
                    <div className="font-bold text-rose-900">
                      Attendance Shortage Alert — Below {threshold}% Minimum Requirement
                    </div>
                    <p className="text-rose-800 mt-0.5">
                      Your current attendance is{' '}
                      <strong className="font-mono-tabular">{pct.toFixed(2)}%</strong>. You must
                      attend upcoming classes regularly to reach the {threshold}% eligibility threshold.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="font-bold text-emerald-950">
                      Eligible — Meeting {threshold}% Minimum Attendance
                    </div>
                    <p className="text-emerald-800 mt-0.5">
                      Your attendance is{' '}
                      <strong className="font-mono-tabular">{pct.toFixed(2)}%</strong>, which meets
                      the {threshold}% departmental requirement.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 4 Required Personal KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Total Working Days"
              value={student.totalWorkingDays}
              subtext="Recorded class days"
              tone="navy"
            />
            <StatCard
              label="Total Present Days"
              value={student.presentDays}
              subtext="Classes attended"
              tone="green"
            />
            <StatCard
              label="Total Absent Days"
              value={student.absentDays}
              subtext="Classes missed"
              tone="red"
            />
            <StatCard
              label="Overall Attendance Percentage"
              value={student.totalWorkingDays > 0 ? `${pct.toFixed(2)}%` : '0.00%'}
              subtext={`Minimum required: ${threshold}%`}
              tone={isShortage ? 'red' : 'green'}
            />
          </div>

          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Attendance Progress Bar Card */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F294A]">Attendance Progress</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Formula: (Present Days / Total Working Days) × 100
                    </p>
                  </div>
                  <span
                    className={`text-xl font-bold font-mono-tabular ${
                      isShortage ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {student.totalWorkingDays > 0 ? `${pct.toFixed(1)}%` : '0.0%'}
                  </span>
                </div>

                <div className="relative pt-2">
                  <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        isShortage ? 'bg-rose-600' : 'bg-[#1E3A8A]'
                      }`}
                      style={{ width: `${Math.min(pct, 100)}%` }}
                    />
                  </div>
                  {/* 80% Threshold Marker */}
                  <div
                    className="absolute top-0 bottom-0 flex flex-col items-center pointer-events-none"
                    style={{ left: `${threshold}%` }}
                  >
                    <div className="w-0.5 h-6 bg-slate-700" />
                    <span className="text-[10px] font-mono-tabular font-semibold text-slate-700 mt-1 -translate-x-1/2">
                      {threshold}% Min
                    </span>
                  </div>
                </div>

                <div className="pt-4 grid grid-cols-2 gap-4 text-xs border-t border-slate-100">
                  <div>
                    <span className="text-slate-500">Present Days:</span>{' '}
                    <strong className="font-mono-tabular text-emerald-700">
                      {student.presentDays}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Absent Days:</span>{' '}
                    <strong className="font-mono-tabular text-rose-600">
                      {student.absentDays}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Monthly Breakdown Chart */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0F294A]">Monthly Attendance Chart</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Month-by-month attendance percentage summary
                  </p>
                </div>
                <StudentMonthlyChart data={data.monthlySummary} />
              </div>
            </div>
          )}

          {(activeTab === 'records' || activeTab === 'overview' || activeTab === 'report') && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0F294A]">
                    {activeTab === 'report'
                      ? 'Individual Attendance Report (View-Only)'
                      : 'Personal Attendance Records'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Total Present: {student.presentDays} · Total Absent: {student.absentDays} ·
                    Overall Percentage: {pct.toFixed(2)}%
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    aria-label="Filter by date"
                    className="px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md"
                  />
                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'all' | 'Present' | 'Absent')
                    }
                    aria-label="Filter by status"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="Present">Present Only</option>
                    <option value="Absent">Absent Only</option>
                  </select>
                </div>
              </div>

              {data.records.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No attendance entries have been recorded for you yet.
                </div>
              ) : filteredRecords.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No attendance records match the selected date or status filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                        <th className="py-3 px-4 font-semibold">Date</th>
                        <th className="py-3 px-4 font-semibold">Attendance Status</th>
                        <th className="py-3 px-4 font-semibold">Remarks</th>
                        <th className="py-3 px-4 font-semibold">Recorded By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRecords.map((rec) => (
                        <tr
                          key={rec.id}
                          className={rec.status === 'Absent' ? 'bg-rose-50/30' : ''}
                        >
                          <td className="py-3 px-4 font-mono-tabular text-xs font-medium text-slate-800">
                            {rec.attendanceDate}
                          </td>
                          <td className="py-3 px-4">
                            <AttendanceStatusBadge status={rec.status} />
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {rec.remarks || '—'}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-500">{rec.markedByName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </SidebarLayout>
  );
}
