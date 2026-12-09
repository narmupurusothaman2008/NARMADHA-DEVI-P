import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { exportReportExcel, exportReportPDF } from '../lib/exportReports';
import { DailyTrendChart, EligibilityDonutChart } from './Charts';
import {
  AttendanceStatusBadge,
  EligibilityLabel,
  ShortageAlertBanner,
  StatCard,
} from './SharedUI';
import type {
  AttendanceEntry,
  ClassSettings,
  DailyTrendPoint,
  DashboardSummary,
  StudentRecord,
} from '../shared/types';

type ReportTab = 'overall' | 'daily' | 'individual' | 'below80';

export function ReportsView({
  summary,
  students,
  dailyTrend,
  entries,
  settings,
}: {
  summary: DashboardSummary;
  students: StudentRecord[];
  dailyTrend: DailyTrendPoint[];
  entries: AttendanceEntry[];
  settings: ClassSettings;
}) {
  const [activeReport, setActiveReport] = useState<ReportTab>('overall');
  const [selectedDate, setSelectedDate] = useState<string>(
    dailyTrend.length > 0 ? dailyTrend[dailyTrend.length - 1].date : summary.todayDate
  );
  const [selectedStudentId, setSelectedStudentId] = useState<number>(
    students.length > 0 ? students[0].id : 0
  );
  const [exportingExcel, setExportingExcel] = useState(false);

  const effectiveStudentId = useMemo(() => {
    if (students.some((s) => s.id === selectedStudentId)) return selectedStudentId;
    return students.length > 0 ? students[0].id : 0;
  }, [students, selectedStudentId]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === effectiveStudentId) ?? null,
    [students, effectiveStudentId]
  );

  const dailyEntries = useMemo(
    () => entries.filter((e) => e.attendanceDate === selectedDate),
    [entries, selectedDate]
  );

  const studentEntries = useMemo(
    () => entries.filter((e) => e.studentId === effectiveStudentId),
    [entries, effectiveStudentId]
  );

  const below80Students = useMemo(
    () =>
      students.filter(
        (s) => s.totalWorkingDays > 0 && s.attendancePercentage < settings.minAttendanceThreshold
      ),
    [students, settings.minAttendanceThreshold]
  );

  const classLabel = `${settings.department} · ${settings.year} – Section ${settings.section}`;

  const buildExportPayload = () => {
    if (activeReport === 'overall') {
      return {
        meta: {
          title: 'Overall Class Attendance Report',
          subtitle: `Academic Year ${settings.academicYear} · Threshold ${settings.minAttendanceThreshold}%`,
          college: settings.collegeName,
          classLabel,
          fileNameBase: 'overall_class_attendance_report',
          summaryLines: [
            `Total Students: ${summary.totalStudents} | Overall Attendance: ${summary.overallAttendancePercentage.toFixed(2)}% | Eligible: ${summary.studentsEligibleCount} | Below ${settings.minAttendanceThreshold}%: ${summary.studentsBelowThreshold}`,
          ],
        },
        columns: [
          { header: 'Roll Number', key: 'rollNumber', width: 16 },
          { header: 'Student Name', key: 'fullName', width: 26 },
          { header: 'Working Days', key: 'totalWorkingDays', width: 14 },
          { header: 'Present Days', key: 'presentDays', width: 14 },
          { header: 'Absent Days', key: 'absentDays', width: 14 },
          { header: 'Attendance %', key: 'percentage', width: 14 },
          { header: 'Status', key: 'status', width: 16 },
        ],
        rows: students.map((s) => ({
          rollNumber: s.rollNumber,
          fullName: s.fullName,
          totalWorkingDays: s.totalWorkingDays,
          presentDays: s.presentDays,
          absentDays: s.absentDays,
          percentage: `${s.attendancePercentage.toFixed(2)}%`,
          status:
            s.totalWorkingDays === 0
              ? 'No Classes'
              : s.eligible
              ? 'Eligible'
              : 'Not Eligible',
        })),
      };
    }

    if (activeReport === 'daily') {
      const presentCnt = dailyEntries.filter((e) => e.status === 'Present').length;
      const absentCnt = dailyEntries.filter((e) => e.status === 'Absent').length;
      return {
        meta: {
          title: `Daily Attendance Report (${selectedDate})`,
          subtitle: `Date: ${selectedDate} · Academic Year ${settings.academicYear}`,
          college: settings.collegeName,
          classLabel,
          fileNameBase: `daily_attendance_${selectedDate}`,
          summaryLines: [
            `Date: ${selectedDate} | Total Marked: ${dailyEntries.length} | Present: ${presentCnt} | Absent: ${absentCnt}`,
          ],
        },
        columns: [
          { header: 'Roll Number', key: 'rollNumber', width: 16 },
          { header: 'Student Name', key: 'studentName', width: 26 },
          { header: 'Date', key: 'attendanceDate', width: 14 },
          { header: 'Status', key: 'status', width: 14 },
          { header: 'Remarks', key: 'remarks', width: 24 },
          { header: 'Marked By', key: 'markedByName', width: 22 },
        ],
        rows: dailyEntries.map((e) => ({
          rollNumber: e.rollNumber,
          studentName: e.studentName,
          attendanceDate: e.attendanceDate,
          status: e.status,
          remarks: e.remarks || '—',
          markedByName: e.markedByName,
        })),
      };
    }

    if (activeReport === 'individual' && selectedStudent) {
      return {
        meta: {
          title: `Individual Student Attendance Report — ${selectedStudent.fullName}`,
          subtitle: `Roll No: ${selectedStudent.rollNumber} · Email: ${selectedStudent.email}`,
          college: settings.collegeName,
          classLabel,
          fileNameBase: `student_report_${selectedStudent.rollNumber}`,
          summaryLines: [
            `Working Days: ${selectedStudent.totalWorkingDays} | Present: ${selectedStudent.presentDays} | Absent: ${selectedStudent.absentDays} | Percentage: ${selectedStudent.attendancePercentage.toFixed(2)}% | Status: ${selectedStudent.totalWorkingDays === 0 ? 'No Classes' : selectedStudent.eligible ? 'Eligible' : 'Not Eligible'}`,
          ],
        },
        columns: [
          { header: 'Date', key: 'attendanceDate', width: 16 },
          { header: 'Status', key: 'status', width: 14 },
          { header: 'Remarks', key: 'remarks', width: 28 },
          { header: 'Marked By', key: 'markedByName', width: 24 },
        ],
        rows: studentEntries.map((e) => ({
          attendanceDate: e.attendanceDate,
          status: e.status,
          remarks: e.remarks || '—',
          markedByName: e.markedByName,
        })),
      };
    }

    return {
      meta: {
        title: `Below ${settings.minAttendanceThreshold}% Attendance Shortage Report`,
        subtitle: `Students requiring immediate attendance attention (Threshold: ${settings.minAttendanceThreshold}%)`,
        college: settings.collegeName,
        classLabel,
        fileNameBase: `below_${settings.minAttendanceThreshold}_attendance_report`,
        summaryLines: [
          `Flagged Students: ${below80Students.length} of ${summary.totalStudents}`,
        ],
      },
      columns: [
        { header: 'Roll Number', key: 'rollNumber', width: 16 },
        { header: 'Student Name', key: 'fullName', width: 26 },
        { header: 'Working Days', key: 'totalWorkingDays', width: 14 },
        { header: 'Present Days', key: 'presentDays', width: 14 },
        { header: 'Absent Days', key: 'absentDays', width: 14 },
        { header: 'Attendance %', key: 'percentage', width: 14 },
        { header: 'Eligibility', key: 'status', width: 16 },
      ],
      rows: below80Students.map((s) => ({
        rollNumber: s.rollNumber,
        fullName: s.fullName,
        totalWorkingDays: s.totalWorkingDays,
        presentDays: s.presentDays,
        absentDays: s.absentDays,
        percentage: `${s.attendancePercentage.toFixed(2)}%`,
        status: 'Not Eligible',
      })),
    };
  };

  const handleExportPDF = () => {
    const payload = buildExportPayload();
    exportReportPDF(payload.meta, payload.columns, payload.rows);
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const payload = buildExportPayload();
      await exportReportExcel(payload.meta, payload.columns, payload.rows);
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 6 Required Report Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          label="Overall Attendance %"
          value={`${summary.overallAttendancePercentage.toFixed(1)}%`}
          tone={
            summary.totalRecords > 0 && summary.overallAttendancePercentage < settings.minAttendanceThreshold
              ? 'red'
              : 'navy'
          }
        />
        <StatCard label="Total Present" value={summary.totalPresent} tone="green" />
        <StatCard label="Total Absent" value={summary.totalAbsent} tone="red" />
        <StatCard label="Total Students" value={summary.totalStudents} tone="navy" />
        <StatCard
          label={`Students ≥ ${settings.minAttendanceThreshold}%`}
          value={summary.studentsEligibleCount}
          tone="green"
        />
        <StatCard
          label={`Students < ${settings.minAttendanceThreshold}%`}
          value={summary.studentsBelowThreshold}
          tone="red"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-bold text-[#0F294A] mb-1">Daily Attendance Trend</h3>
          <p className="text-xs text-slate-500 mb-4">
            Session-by-session Present vs Absent ratio for IT Second Year B Section
          </p>
          <DailyTrendChart data={dailyTrend} />
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0F294A] mb-1">Eligibility Distribution</h3>
            <p className="text-xs text-slate-500 mb-4">
              {settings.minAttendanceThreshold}% minimum attendance threshold breakdown
            </p>
          </div>
          <EligibilityDonutChart
            eligibleCount={summary.studentsEligibleCount}
            belowCount={summary.studentsBelowThreshold}
            pendingCount={summary.studentsPendingCount}
            threshold={settings.minAttendanceThreshold}
          />
        </div>
      </div>

      {/* Report Selector & Export Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                { id: 'overall', label: 'Overall Class Report' },
                { id: 'daily', label: 'Daily Attendance Report' },
                { id: 'individual', label: 'Individual Student Report' },
                { id: 'below80', label: `Below ${settings.minAttendanceThreshold}% Report` },
              ] as { id: ReportTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveReport(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  activeReport === tab.id
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A8A] rounded-md whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              disabled={exportingExcel}
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F294A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md whitespace-nowrap disabled:opacity-60"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{exportingExcel ? 'Exporting...' : 'Export Excel (.xlsx)'}</span>
            </button>
          </div>
        </div>

        {/* Sub-controls for Daily / Individual Reports */}
        {activeReport === 'daily' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
            <label className="text-xs font-semibold text-slate-700">Select Report Date:</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <span className="text-xs text-slate-500">
              {dailyEntries.length} student record{dailyEntries.length === 1 ? '' : 's'} on this date
            </span>
          </div>
        )}

        {activeReport === 'individual' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
            <label className="text-xs font-semibold text-slate-700">Select Student:</label>
            <select
              value={effectiveStudentId}
              onChange={(e) => setSelectedStudentId(Number(e.target.value))}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white min-w-[260px] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {students.length === 0 ? (
                <option value={0}>No students available</option>
              ) : (
                students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.rollNumber} — {s.fullName} ({s.attendancePercentage.toFixed(1)}%)
                  </option>
                ))
              )}
            </select>
          </div>
        )}
      </div>

      {/* Report Content Table */}
      {activeReport === 'overall' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F294A]">Overall Class Attendance Report</h3>
            <span className="text-xs text-slate-500">{classLabel}</span>
          </div>
          {students.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No students registered in IT Second Year B Section yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <th className="py-3 px-4 font-semibold">Roll Number</th>
                    <th className="py-3 px-4 font-semibold">Student Name</th>
                    <th className="py-3 px-4 font-semibold text-right">Working Days</th>
                    <th className="py-3 px-4 font-semibold text-right">Present Days</th>
                    <th className="py-3 px-4 font-semibold text-right">Absent Days</th>
                    <th className="py-3 px-4 font-semibold text-right">Attendance %</th>
                    <th className="py-3 px-4 font-semibold">Eligibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => {
                    const isShortage =
                      s.totalWorkingDays > 0 &&
                      s.attendancePercentage < settings.minAttendanceThreshold;
                    return (
                      <tr key={s.id} className={isShortage ? 'bg-rose-50/50' : ''}>
                        <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#0F294A]">
                          {s.rollNumber}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">{s.fullName}</td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-right">
                          {s.totalWorkingDays}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-right text-emerald-700 font-semibold">
                          {s.presentDays}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-right text-rose-600 font-semibold">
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
      )}

      {activeReport === 'daily' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F294A]">
              Daily Attendance Report · <span className="font-mono-tabular">{selectedDate}</span>
            </h3>
            <span className="text-xs font-mono-tabular text-slate-600">
              Present: {dailyEntries.filter((e) => e.status === 'Present').length} · Absent:{' '}
              {dailyEntries.filter((e) => e.status === 'Absent').length}
            </span>
          </div>
          {dailyEntries.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No attendance entries recorded for {selectedDate}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <th className="py-3 px-4 font-semibold">Roll Number</th>
                    <th className="py-3 px-4 font-semibold">Student Name</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Remarks</th>
                    <th className="py-3 px-4 font-semibold">Marked By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyEntries.map((e) => (
                    <tr key={e.id}>
                      <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#0F294A]">
                        {e.rollNumber}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{e.studentName}</td>
                      <td className="py-3 px-4">
                        <AttendanceStatusBadge status={e.status} />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{e.remarks || '—'}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">{e.markedByName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeReport === 'individual' && (
        <div className="space-y-4">
          {selectedStudent ? (
            <>
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-[#0F294A]">
                      {selectedStudent.fullName}
                    </h3>
                    <p className="text-xs font-mono-tabular text-slate-500 mt-0.5">
                      {selectedStudent.rollNumber} · {selectedStudent.email} · {classLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Attendance Percentage</div>
                      <div
                        className={`text-xl font-bold font-mono-tabular ${
                          selectedStudent.totalWorkingDays > 0 &&
                          selectedStudent.attendancePercentage < settings.minAttendanceThreshold
                            ? 'text-rose-600'
                            : 'text-emerald-700'
                        }`}
                      >
                        {selectedStudent.totalWorkingDays > 0
                          ? `${selectedStudent.attendancePercentage.toFixed(2)}%`
                          : '0.00%'}
                      </div>
                    </div>
                    <EligibilityLabel
                      eligible={selectedStudent.eligible}
                      totalWorkingDays={selectedStudent.totalWorkingDays}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-500">Total Working Days:</span>{' '}
                    <strong className="font-mono-tabular text-slate-900">
                      {selectedStudent.totalWorkingDays}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Present Days:</span>{' '}
                    <strong className="font-mono-tabular text-emerald-700">
                      {selectedStudent.presentDays}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Absent Days:</span>{' '}
                    <strong className="font-mono-tabular text-rose-600">
                      {selectedStudent.absentDays}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                {studentEntries.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No attendance records found for {selectedStudent.fullName}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                          <th className="py-3 px-4 font-semibold">Date</th>
                          <th className="py-3 px-4 font-semibold">Status</th>
                          <th className="py-3 px-4 font-semibold">Remarks</th>
                          <th className="py-3 px-4 font-semibold">Marked By</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentEntries.map((e) => (
                          <tr key={e.id}>
                            <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700">
                              {e.attendanceDate}
                            </td>
                            <td className="py-3 px-4">
                              <AttendanceStatusBadge status={e.status} />
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">{e.remarks || '—'}</td>
                            <td className="py-3 px-4 text-xs text-slate-500">{e.markedByName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
              Register students to generate individual attendance reports.
            </div>
          )}
        </div>
      )}

      {activeReport === 'below80' && (
        <div className="space-y-4">
          <ShortageAlertBanner
            students={below80Students}
            threshold={settings.minAttendanceThreshold}
          />
        </div>
      )}
    </div>
  );
}
