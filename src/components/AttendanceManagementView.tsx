import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Lock, Pencil, Save, Search, XCircle } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import type { AttendanceStatus, DailyRosterItem } from '../shared/types';

function todayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function AttendanceManagementView({
  onSaved,
}: {
  onSaved: () => Promise<void>;
}) {
  const [date, setDate] = useState(todayDateString());
  const [roster, setRoster] = useState<DailyRosterItem[]>([]);
  const [draftStatus, setDraftStatus] = useState<Record<number, AttendanceStatus>>({});
  const [draftRemarks, setDraftRemarks] = useState<Record<number, string>>({});
  const [alreadyMarked, setAlreadyMarked] = useState(false);
  const [editUnlocked, setEditUnlocked] = useState(false);

  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadDateRoster = useCallback(async (targetDate: string) => {
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const data = await apiFetch<{
        date: string;
        alreadyMarked: boolean;
        roster: DailyRosterItem[];
      }>(`/api/attendance/date/${targetDate}`);

      setRoster(data.roster);
      setAlreadyMarked(data.alreadyMarked);
      setEditUnlocked(!data.alreadyMarked);

      const statusMap: Record<number, AttendanceStatus> = {};
      const remarksMap: Record<number, string> = {};
      data.roster.forEach((item) => {
        statusMap[item.studentId] = item.status ?? 'Present';
        remarksMap[item.studentId] = item.remarks ?? '';
      });
      setDraftStatus(statusMap);
      setDraftRemarks(remarksMap);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load class roster.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDateRoster(date);
  }, [date, loadDateRoster]);

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roster.filter(
      (r) =>
        !q ||
        r.fullName.toLowerCase().includes(q) ||
        r.rollNumber.toLowerCase().includes(q)
    );
  }, [roster, search]);

  const summaryCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    roster.forEach((r) => {
      if (draftStatus[r.studentId] === 'Absent') absent += 1;
      else present += 1;
    });
    return { present, absent, total: roster.length };
  }, [roster, draftStatus]);

  const markAll = (status: AttendanceStatus) => {
    if (!editUnlocked) return;
    const next: Record<number, AttendanceStatus> = {};
    roster.forEach((r) => {
      next[r.studentId] = status;
    });
    setDraftStatus(next);
  };

  const handleSaveAttendance = async () => {
    if (roster.length === 0) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const entries = roster.map((r) => ({
        studentId: r.studentId,
        status: draftStatus[r.studentId] ?? 'Present',
        remarks: draftRemarks[r.studentId] ?? '',
      }));

      await apiFetch('/api/attendance/daily', {
        method: 'POST',
        body: JSON.stringify({
          date,
          allowOverwrite: alreadyMarked && editUnlocked,
          entries,
        }),
      });

      await loadDateRoster(date);
      await onSaved();
      setSuccessMsg(`Attendance saved for ${date} (${entries.length} students recorded).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Controls Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0F294A]">Daily Attendance Marking</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Information Technology · Second Year – B Section · Duplicate entries for the same student and date are prevented.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-500" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search roll or name..."
                className="pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>
        </div>

        {/* Duplicate / Edit Mode Banner */}
        {!loading && roster.length > 0 && (
          <div
            className={`rounded-md border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              alreadyMarked
                ? editUnlocked
                  ? 'bg-sky-50 border-sky-200'
                  : 'bg-amber-50 border-amber-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="text-xs">
              {alreadyMarked ? (
                editUnlocked ? (
                  <span className="font-medium text-[#0F294A]">
                    Edit Mode Enabled for <span className="font-mono-tabular">{date}</span> — Updating existing records will overwrite prior statuses for this date without creating duplicates.
                  </span>
                ) : (
                  <span className="font-medium text-amber-900">
                    Attendance for <span className="font-mono-tabular">{date}</span> is already recorded. Unlock edit mode to modify entries.
                  </span>
                )
              ) : (
                <span className="font-medium text-slate-700">
                  New attendance session for <span className="font-mono-tabular">{date}</span>.
                </span>
              )}
            </div>

            {alreadyMarked && (
              <button
                type="button"
                onClick={() => setEditUnlocked((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {editUnlocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Lock Editing</span>
                  </>
                ) : (
                  <>
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Existing Attendance</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {error && (
          <div className="px-3.5 py-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="px-3.5 py-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
            {successMsg}
          </div>
        )}

        {/* Quick Actions & Counters */}
        {roster.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-4 text-xs font-mono-tabular">
              <span className="text-slate-600">
                Total: <strong className="text-slate-900">{summaryCounts.total}</strong>
              </span>
              <span className="text-emerald-700">
                Present: <strong>{summaryCounts.present}</strong>
              </span>
              <span className="text-rose-600">
                Absent: <strong>{summaryCounts.absent}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!editUnlocked}
                onClick={() => markAll('Present')}
                className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 border border-emerald-200 rounded-md whitespace-nowrap"
              >
                Mark All Present
              </button>
              <button
                type="button"
                disabled={!editUnlocked}
                onClick={() => markAll('Absent')}
                className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 border border-rose-200 rounded-md whitespace-nowrap"
              >
                Mark All Absent
              </button>
              <button
                type="button"
                disabled={!editUnlocked || saving}
                onClick={handleSaveAttendance}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A8A] disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {saving
                    ? 'Saving...'
                    : alreadyMarked
                    ? 'Update Daily Attendance'
                    : 'Save Daily Attendance'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Roster Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading class roster...</div>
        ) : roster.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">No students registered yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Once students are registered under IT Second Year B Section, they will appear here for daily attendance marking.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-3 px-4 font-semibold">Roll Number</th>
                  <th className="py-3 px-4 font-semibold">Student Name</th>
                  <th className="py-3 px-4 font-semibold">Attendance Status</th>
                  <th className="py-3 px-4 font-semibold">Remarks</th>
                  <th className="py-3 px-4 font-semibold text-right">Last Marked By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRoster.map((item) => {
                  const status = draftStatus[item.studentId] ?? 'Present';
                  return (
                    <tr key={item.studentId} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#0F294A] whitespace-nowrap">
                        {item.rollNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{item.fullName}</div>
                        <div className="text-xs text-slate-500">{item.email}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                          <button
                            type="button"
                            disabled={!editUnlocked}
                            onClick={() =>
                              setDraftStatus((prev) => ({
                                ...prev,
                                [item.studentId]: 'Present',
                              }))
                            }
                            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                              status === 'Present'
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            } disabled:opacity-75`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Present</span>
                          </button>
                          <button
                            type="button"
                            disabled={!editUnlocked}
                            onClick={() =>
                              setDraftStatus((prev) => ({
                                ...prev,
                                [item.studentId]: 'Absent',
                              }))
                            }
                            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                              status === 'Absent'
                                ? 'bg-rose-600 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            } disabled:opacity-75`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Absent</span>
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          disabled={!editUnlocked}
                          value={draftRemarks[item.studentId] ?? ''}
                          onChange={(e) =>
                            setDraftRemarks((prev) => ({
                              ...prev,
                              [item.studentId]: e.target.value,
                            }))
                          }
                          placeholder="Optional note (e.g. Medical leave)"
                          className="w-full min-w-[160px] px-2.5 py-1.5 text-xs border border-slate-200 rounded bg-white disabled:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                        />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 text-right whitespace-nowrap">
                        {item.markedByName ?? 'Not yet marked'}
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
  );
}
