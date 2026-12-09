import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  ClipboardList,
  FileBarChart2,
  GraduationCap,
  LayoutDashboard,
  Percent,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, ApiError } from '../lib/api';
import { AttendanceManagementView } from './AttendanceManagementView';
import { AttendanceRecordsView } from './AttendanceRecordsView';
import { DailyTrendChart, EligibilityDonutChart } from './Charts';
import { ReportsView } from './ReportsView';
import { EligibilityLabel, ShortageAlertBanner, StatCard } from './SharedUI';
import { SidebarLayout, type NavItem } from './SidebarLayout';
import { StudentManagementView } from './StudentManagementView';
import type {
  AttendanceEntry,
  ClassSettings,
  DailyTrendPoint,
  DashboardSummary,
  StudentRecord,
} from '../shared/types';

type FacultyTab =
  | 'overview'
  | 'students'
  | 'daily'
  | 'records'
  | 'percentages'
  | 'reports';

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Student List', icon: GraduationCap },
  { id: 'daily', label: 'Daily Attendance', icon: CalendarCheck },
  { id: 'records', label: 'Attendance Records', icon: ClipboardList },
  { id: 'percentages', label: 'Student Attendance %', icon: Percent },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
];

export function FacultyDashboard() {
  const { user, logout, setSettings: setAuthSettings } = useAuth();
  const [activeTab, setActiveTab] = useState<FacultyTab>('overview');

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [dailyTrend, setDailyTrend] = useState<DailyTrendPoint[]>([]);
  const [settings, setSettings] = useState<ClassSettings | null>(null);

  const [pctSearch, setPctSearch] = useState('');
  const [pctOnlyBelow, setPctOnlyBelow] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch<{
        summary: DashboardSummary;
        students: StudentRecord[];
        dailyTrend: DailyTrendPoint[];
        entries: AttendanceEntry[];
        settings: ClassSettings;
      }>('/api/reports/overview');

      setSummary(res.summary);
      setStudents(res.students);
      setDailyTrend(res.dailyTrend);
      setEntries(res.entries);
      setSettings(res.settings);
      setAuthSettings(res.settings);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load faculty workspace.');
    } finally {
      setLoading(false);
    }
  }, [setAuthSettings]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredPercentageStudents = useMemo(() => {
    const q = pctSearch.trim().toLowerCase();
    const threshold = summary?.threshold ?? 80;
    return students.filter((s) => {
      if (
        q &&
        !s.fullName.toLowerCase().includes(q) &&
        !s.rollNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (pctOnlyBelow && !(s.totalWorkingDays > 0 && s.attendancePercentage < threshold)) {
        return false;
      }
      return true;
    });
  }, [students, pctSearch, pctOnlyBelow, summary?.threshold]);

  if (!user) return null;

  const pageTitle =
    NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Dashboard Overview';

  return (
    <SidebarLayout
      user={user}
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as FacultyTab)}
      onLogout={logout}
      pageTitle={pageTitle}
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
          Loading Faculty Portal...
        </div>
      ) : error || !summary || !settings ? (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-6 text-xs text-rose-700">
          {error || 'Unable to load faculty data.'}
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard
                  label="Class Students"
                  value={summary.totalStudents}
                  subtext="IT · II Year – B Sec"
                  tone="navy"
                />
                <StatCard
                  label="Today Present"
                  value={summary.todayPresent}
                  subtext={`Date: ${summary.todayDate}`}
                  tone="green"
                />
                <StatCard
                  label="Today Absent"
                  value={summary.todayAbsent}
                  subtext={`Marked: ${summary.todayMarked} / ${summary.totalStudents}`}
                  tone="red"
                />
                <StatCard
                  label="Overall Class %"
                  value={`${summary.overallAttendancePercentage.toFixed(1)}%`}
                  subtext={`${summary.totalRecords} total records`}
                  tone="navy"
                />
                <StatCard
                  label={`Below ${summary.threshold}%`}
                  value={summary.studentsBelowThreshold}
                  subtext="Attendance shortage"
                  tone={summary.studentsBelowThreshold > 0 ? 'red' : 'green'}
                />
              </div>

              <ShortageAlertBanner
                students={summary.shortageStudents}
                threshold={summary.threshold}
              />

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-sm font-bold text-[#0F294A]">Daily Attendance Trend</h2>
                      <p className="text-xs text-slate-500">
                        IT Second Year B Section session attendance
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('daily')}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A8A] rounded-md whitespace-nowrap"
                    >
                      Mark Today&apos;s Attendance
                    </button>
                  </div>
                  <DailyTrendChart data={dailyTrend} />
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F294A]">Class Eligibility</h2>
                    <p className="text-xs text-slate-500 mb-4">
                      {summary.threshold}% minimum threshold
                    </p>
                  </div>
                  <EligibilityDonutChart
                    eligibleCount={summary.studentsEligibleCount}
                    belowCount={summary.studentsBelowThreshold}
                    pendingCount={summary.studentsPendingCount}
                    threshold={summary.threshold}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'students' && (
            <StudentManagementView
              students={students}
              threshold={summary.threshold}
              canManage={false}
              onChanged={loadData}
            />
          )}

          {activeTab === 'daily' && <AttendanceManagementView onSaved={loadData} />}

          {activeTab === 'records' && (
            <AttendanceRecordsView
              summary={summary}
              students={students}
              entries={entries}
              canEdit={true}
              canDelete={false}
              onChanged={loadData}
            />
          )}

          {activeTab === 'percentages' && (
            <div className="space-y-5">
              <ShortageAlertBanner
                students={summary.shortageStudents}
                threshold={summary.threshold}
              />

              <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F294A]">
                    Student Attendance Percentage
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Calculated automatically as (Total Present Days / Total Working Days) × 100
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pctSearch}
                      onChange={(e) => setPctSearch(e.target.value)}
                      placeholder="Search name or roll..."
                      className="pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                  <label className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pctOnlyBelow}
                      onChange={(e) => setPctOnlyBelow(e.target.checked)}
                    />
                    <span>Below {summary.threshold}% Only</span>
                  </label>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                {filteredPercentageStudents.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No students match your search criteria.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                          <th className="py-3 px-4 font-semibold">Roll Number</th>
                          <th className="py-3 px-4 font-semibold">Student Name</th>
                          <th className="py-3 px-4 font-semibold text-right">Working Days</th>
                          <th className="py-3 px-4 font-semibold text-right">Present</th>
                          <th className="py-3 px-4 font-semibold text-right">Absent</th>
                          <th className="py-3 px-4 font-semibold text-right">Percentage</th>
                          <th className="py-3 px-4 font-semibold">Eligibility</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPercentageStudents.map((s) => {
                          const isShortage =
                            s.totalWorkingDays > 0 && s.attendancePercentage < summary.threshold;
                          return (
                            <tr
                              key={s.id}
                              className={isShortage ? 'bg-rose-50/50' : 'hover:bg-slate-50'}
                            >
                              <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#0F294A]">
                                {s.rollNumber}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                {s.fullName}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-xs text-right">
                                {s.totalWorkingDays}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-xs text-right font-semibold text-emerald-700">
                                {s.presentDays}
                              </td>
                              <td className="py-3 px-4 font-mono-tabular text-xs text-right font-semibold text-rose-600">
                                {s.absentDays}
                              </td>
                              <td
                                className={`py-3 px-4 font-mono-tabular text-xs text-right font-bold ${
                                  isShortage ? 'text-rose-600' : 'text-emerald-700'
                                }`}
                              >
                                {s.totalWorkingDays > 0
                                  ? `${s.attendancePercentage.toFixed(2)}%`
                                  : '0.00%'}
                              </td>
                              <td className="py-3 px-4">
                                <EligibilityLabel
                                  eligible={s.eligible}
                                  totalWorkingDays={s.totalWorkingDays}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <ReportsView
              summary={summary}
              students={students}
              dailyTrend={dailyTrend}
              entries={entries}
              settings={settings}
            />
          )}
        </>
      )}
    </SidebarLayout>
  );
}
