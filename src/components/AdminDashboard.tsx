import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck,
  ClipboardList,
  FileBarChart2,
  GraduationCap,
  LayoutDashboard,
  Settings,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, ApiError } from '../lib/api';
import { AttendanceManagementView } from './AttendanceManagementView';
import { AttendanceRecordsView } from './AttendanceRecordsView';
import { DailyTrendChart, EligibilityDonutChart } from './Charts';
import { FacultyManagementView } from './FacultyManagementView';
import { ReportsView } from './ReportsView';
import { SettingsView } from './SettingsView';
import {
  AttendanceStatusBadge,
  ShortageAlertBanner,
  StatCard,
} from './SharedUI';
import { SidebarLayout, type NavItem } from './SidebarLayout';
import { StudentManagementView } from './StudentManagementView';
import type {
  AttendanceEntry,
  ClassSettings,
  DailyTrendPoint,
  DashboardSummary,
  FacultyRecord,
  StudentRecord,
} from '../shared/types';

type AdminTab =
  | 'overview'
  | 'students'
  | 'faculty'
  | 'attendance'
  | 'records'
  | 'reports'
  | 'settings';

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Student Management', icon: GraduationCap },
  { id: 'faculty', label: 'Faculty Management', icon: Users },
  { id: 'attendance', label: 'Attendance Management', icon: CalendarCheck },
  { id: 'records', label: 'Attendance Records', icon: ClipboardList },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AdminDashboard() {
  const { user, logout, setSettings: setAuthSettings } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [faculty, setFaculty] = useState<FacultyRecord[]>([]);
  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [dailyTrend, setDailyTrend] = useState<DailyTrendPoint[]>([]);
  const [settings, setSettings] = useState<ClassSettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [reportsRes, facultyRes] = await Promise.all([
        apiFetch<{
          summary: DashboardSummary;
          students: StudentRecord[];
          dailyTrend: DailyTrendPoint[];
          entries: AttendanceEntry[];
          settings: ClassSettings;
        }>('/api/reports/overview'),
        apiFetch<{ faculty: FacultyRecord[] }>('/api/faculty'),
      ]);

      setSummary(reportsRes.summary);
      setStudents(reportsRes.students);
      setDailyTrend(reportsRes.dailyTrend);
      setEntries(reportsRes.entries);
      setSettings(reportsRes.settings);
      setAuthSettings(reportsRes.settings);
      setFaculty(facultyRes.faculty);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [setAuthSettings]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!user) return null;

  const pageTitle =
    NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Dashboard Overview';

  return (
    <SidebarLayout
      user={user}
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as AdminTab)}
      onLogout={logout}
      pageTitle={pageTitle}
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
          Loading Administrator Dashboard...
        </div>
      ) : error || !summary || !settings ? (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-6 text-xs text-rose-700">
          {error || 'Dashboard data unavailable.'}
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* 6 Required Admin Overview KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                <StatCard
                  label="Total Students"
                  value={summary.totalStudents}
                  subtext="IT · II Year – B Sec"
                  tone="navy"
                />
                <StatCard
                  label="Total Faculty"
                  value={summary.totalFaculty}
                  subtext="IT Department"
                  tone="navy"
                />
                <StatCard
                  label="Total Present"
                  value={summary.totalPresent}
                  subtext={`Today: ${summary.todayPresent}`}
                  tone="green"
                />
                <StatCard
                  label="Total Absent"
                  value={summary.totalAbsent}
                  subtext={`Today: ${summary.todayAbsent}`}
                  tone="red"
                />
                <StatCard
                  label="Overall Attendance %"
                  value={`${summary.overallAttendancePercentage.toFixed(1)}%`}
                  subtext={`${summary.totalRecords} total records`}
                  tone={
                    summary.totalRecords > 0 &&
                    summary.overallAttendancePercentage < summary.threshold
                      ? 'red'
                      : 'navy'
                  }
                />
                <StatCard
                  label={`Students Below ${summary.threshold}%`}
                  value={summary.studentsBelowThreshold}
                  subtext="Shortage alert count"
                  tone={summary.studentsBelowThreshold > 0 ? 'red' : 'green'}
                />
              </div>

              {/* Shortage Alert */}
              <ShortageAlertBanner
                students={summary.shortageStudents}
                threshold={summary.threshold}
              />

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-sm font-bold text-[#0F294A]">
                        Class Attendance Trend
                      </h2>
                      <p className="text-xs text-slate-500">
                        Daily attendance breakdown for Information Technology · II Year – B Section
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('attendance')}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A8A] rounded-md whitespace-nowrap"
                    >
                      Mark Attendance
                    </button>
                  </div>
                  <DailyTrendChart data={dailyTrend} />
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F294A]">Eligibility Overview</h2>
                    <p className="text-xs text-slate-500 mb-4">
                      Minimum threshold: {summary.threshold}%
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

              {/* Recent Attendance Activity Table */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#0F294A]">Recent Attendance Records</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('records')}
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    View All Records
                  </button>
                </div>
                {summary.recentEntries.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No attendance records yet. Register students and mark daily attendance to see records here.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                          <th className="py-2.5 px-4 font-semibold">Date</th>
                          <th className="py-2.5 px-4 font-semibold">Roll Number</th>
                          <th className="py-2.5 px-4 font-semibold">Student Name</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold">Marked By</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {summary.recentEntries.slice(0, 8).map((entry) => (
                          <tr key={entry.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-700">
                              {entry.attendanceDate}
                            </td>
                            <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-[#0F294A]">
                              {entry.rollNumber}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-slate-900">
                              {entry.studentName}
                            </td>
                            <td className="py-2.5 px-4">
                              <AttendanceStatusBadge status={entry.status} />
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-500">
                              {entry.markedByName}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'students' && (
            <StudentManagementView
              students={students}
              threshold={summary.threshold}
              canManage={true}
              onChanged={loadAll}
            />
          )}

          {activeTab === 'faculty' && (
            <FacultyManagementView faculty={faculty} onChanged={loadAll} />
          )}

          {activeTab === 'attendance' && <AttendanceManagementView onSaved={loadAll} />}

          {activeTab === 'records' && (
            <AttendanceRecordsView
              summary={summary}
              students={students}
              entries={entries}
              canEdit={true}
              canDelete={true}
              onChanged={loadAll}
            />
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

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onSettingsUpdated={(updated) => {
                setSettings(updated);
                setAuthSettings(updated);
                void loadAll();
              }}
            />
          )}
        </>
      )}
    </SidebarLayout>
  );
}
