import React, { useMemo, useState } from 'react';
import { Pencil, Search, Trash2, X } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import {
  AttendanceStatusBadge,
  EligibilityLabel,
  ShortageAlertBanner,
  StatCard,
} from './SharedUI';
import type {
  AttendanceEntry,
  AttendanceStatus,
  DashboardSummary,
  StudentRecord,
} from '../shared/types';

export function AttendanceRecordsView({
  summary,
  students,
  entries,
  canEdit,
  canDelete,
  onChanged,
}: {
  summary: DashboardSummary;
  students: StudentRecord[];
  entries: AttendanceEntry[];
  canEdit: boolean;
  canDelete: boolean;
  onChanged: () => Promise<void>;
}) {
  const [viewMode, setViewMode] = useState<'studentSummary' | 'dateLog'>('studentSummary');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Present' | 'Absent'>('all');
  const [below80Only, setBelow80Only] = useState(false);
  const [minPct, setMinPct] = useState('');
  const [maxPct, setMaxPct] = useState('');

  const [editingEntry, setEditingEntry] = useState<AttendanceEntry | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('Present');
  const [editRemarks, setEditRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPct !== '' ? Number(minPct) : null;
    const max = maxPct !== '' ? Number(maxPct) : null;

    return students.filter((s) => {
      if (
        q &&
        !s.fullName.toLowerCase().includes(q) &&
        !s.rollNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (below80Only && !(s.totalWorkingDays > 0 && s.attendancePercentage < summary.threshold)) {
        return false;
      }
      if (min !== null && !Number.isNaN(min) && s.attendancePercentage < min) {
        return false;
      }
      if (max !== null && !Number.isNaN(max) && s.attendancePercentage > max) {
        return false;
      }
      return true;
    });
  }, [students, search, below80Only, minPct, maxPct, summary.threshold]);

  const studentById = useMemo(() => {
    const map = new Map<number, StudentRecord>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minPct !== '' ? Number(minPct) : null;
    const max = maxPct !== '' ? Number(maxPct) : null;

    return entries.filter((entry) => {
      if (
        q &&
        !entry.studentName.toLowerCase().includes(q) &&
        !entry.rollNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (dateFilter && entry.attendanceDate !== dateFilter) {
        return false;
      }
      if (statusFilter !== 'all' && entry.status !== statusFilter) {
        return false;
      }
      const st = studentById.get(entry.studentId);
      if (below80Only && (!st || st.totalWorkingDays === 0 || st.attendancePercentage >= summary.threshold)) {
        return false;
      }
      if (min !== null && !Number.isNaN(min) && (!st || st.attendancePercentage < min)) {
        return false;
      }
      if (max !== null && !Number.isNaN(max) && (!st || st.attendancePercentage > max)) {
        return false;
      }
      return true;
    });
  }, [
    entries,
    search,
    dateFilter,
    statusFilter,
    below80Only,
    minPct,
    maxPct,
    studentById,
    summary.threshold,
  ]);

  const openEdit = (entry: AttendanceEntry) => {
    setEditingEntry(entry);
    setEditStatus(entry.status);
    setEditRemarks(entry.remarks);
    setError(null);
  };

  const handleUpdateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/attendance/${editingEntry.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: editStatus, remarks: editRemarks }),
      });
      await onChanged();
      setEditingEntry(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update attendance record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (entryId: number) => {
    try {
      await apiFetch(`/api/attendance/${entryId}`, { method: 'DELETE' });
      await onChanged();
    } catch (err) {
      console.error('Delete entry error:', err);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setDateFilter('');
    setStatusFilter('all');
    setBelow80Only(false);
    setMinPct('');
    setMaxPct('');
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Attendance Records"
          value={summary.totalRecords}
          subtext="Across all recorded sessions"
          tone="navy"
        />
        <StatCard
          label="Present Records"
          value={summary.totalPresent}
          subtext="Verified class attendances"
          tone="green"
        />
        <StatCard
          label="Absent Records"
          value={summary.totalAbsent}
          subtext="Recorded absences"
          tone="red"
        />
        <StatCard
          label="Overall Attendance Percentage"
          value={`${summary.overallAttendancePercentage.toFixed(2)}%`}
          subtext={`${summary.studentsBelowThreshold} student(s) below ${summary.threshold}%`}
          tone={
            summary.totalRecords > 0 && summary.overallAttendancePercentage < summary.threshold
              ? 'red'
              : 'navy'
          }
        />
      </div>

      {/* Shortage Alert */}
      <ShortageAlertBanner students={summary.shortageStudents} threshold={summary.threshold} />

      {/* Search & Filter Panel */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
            <button
              type="button"
              onClick={() => setViewMode('studentSummary')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                viewMode === 'studentSummary'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Student Percentages ({filteredStudents.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('dateLog')}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                viewMode === 'dateLog'
                  ? 'bg-[#0F294A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Date-Wise Attendance Log ({filteredEntries.length})
            </button>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-[#2563EB] hover:underline self-start md:self-auto"
          >
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name or roll number..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                if (e.target.value) setViewMode('dateLog');
              }}
              aria-label="Filter by date"
              className="w-full px-3 py-2 text-xs font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'Present' | 'Absent');
                if (e.target.value !== 'all') setViewMode('dateLog');
              }}
              aria-label="Filter by Present or Absent"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              <option value="all">All Statuses</option>
              <option value="Present">Present Only</option>
              <option value="Absent">Absent Only</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={100}
              value={minPct}
              onChange={(e) => setMinPct(e.target.value)}
              placeholder="Min %"
              className="w-full px-2.5 py-2 text-xs font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <span className="text-slate-400 text-xs">–</span>
            <input
              type="number"
              min={0}
              max={100}
              value={maxPct}
              onChange={(e) => setMaxPct(e.target.value)}
              placeholder="Max %"
              className="w-full px-2.5 py-2 text-xs font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <label className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50/70 border border-rose-200 rounded-md cursor-pointer select-none">
            <input
              type="checkbox"
              checked={below80Only}
              onChange={(e) => setBelow80Only(e.target.checked)}
              className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
            />
            <span>Below {summary.threshold}% Only</span>
          </label>
        </div>
      </div>

      {/* Main Records Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {viewMode === 'studentSummary' ? (
          filteredStudents.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No student attendance summaries match your filter criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <th className="py-3 px-4 font-semibold">Roll Number</th>
                    <th className="py-3 px-4 font-semibold">Student Name</th>
                    <th className="py-3 px-4 font-semibold text-right">Total Working Days</th>
                    <th className="py-3 px-4 font-semibold text-right">Present Days</th>
                    <th className="py-3 px-4 font-semibold text-right">Absent Days</th>
                    <th className="py-3 px-4 font-semibold text-right">Attendance %</th>
                    <th className="py-3 px-4 font-semibold">Attendance Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((s) => {
                    const isShortage =
                      s.totalWorkingDays > 0 && s.attendancePercentage < summary.threshold;
                    return (
                      <tr
                        key={s.id}
                        className={
                          isShortage ? 'bg-rose-50/50 hover:bg-rose-50' : 'hover:bg-slate-50'
                        }
                      >
                        <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#0F294A]">
                          {s.rollNumber}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{s.fullName}</td>
                        <td className="py-3 px-4 font-mono-tabular text-xs text-right text-slate-700">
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
                            isShortage
                              ? 'text-rose-600'
                              : s.totalWorkingDays > 0
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {s.totalWorkingDays > 0
                            ? `${s.attendancePercentage.toFixed(2)}%`
                            : '0.00%'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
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
          )
        ) : filteredEntries.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No date-wise attendance records match your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Roll Number</th>
                  <th className="py-3 px-4 font-semibold">Student Name</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Remarks</th>
                  <th className="py-3 px-4 font-semibold">Marked By</th>
                  {(canEdit || canDelete) && (
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {entry.attendanceDate}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#0F294A] whitespace-nowrap">
                      {entry.rollNumber}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{entry.studentName}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <AttendanceStatusBadge status={entry.status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {entry.remarks || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {entry.markedByName}
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(entry)}
                              title="Edit record"
                              className="p-1.5 text-slate-500 hover:text-[#2563EB] hover:bg-sky-50 rounded"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(entry.id)}
                              title="Delete record"
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Individual Record Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0F294A]">Edit Attendance Entry</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingEntry.studentName} ({editingEntry.rollNumber}) ·{' '}
                  <span className="font-mono-tabular">{editingEntry.attendanceDate}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-3 px-3 py-2 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleUpdateEntry} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Attendance Status
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditStatus('Present')}
                    className={`py-2 text-xs font-semibold rounded-md border ${
                      editStatus === 'Present'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Present
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditStatus('Absent')}
                    className={`py-2 text-xs font-semibold rounded-md border ${
                      editStatus === 'Absent'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Absent
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Remarks
                </label>
                <input
                  type="text"
                  value={editRemarks}
                  onChange={(e) => setEditRemarks(e.target.value)}
                  placeholder="Optional note"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A8A] disabled:opacity-60 rounded-md"
                >
                  {saving ? 'Updating...' : 'Save Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
