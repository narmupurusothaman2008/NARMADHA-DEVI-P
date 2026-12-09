import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, ApiError } from '../lib/api';
import type { ClassSettings } from '../shared/types';

export function SettingsView({
  settings,
  onSettingsUpdated,
}: {
  settings: ClassSettings;
  onSettingsUpdated: (updated: ClassSettings) => void;
}) {
  const { user } = useAuth();

  const [academicYear, setAcademicYear] = useState(settings.academicYear);
  const [threshold, setThreshold] = useState(String(settings.minAttendanceThreshold));
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [settingsErr, setSettingsErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsErr(null);
    setSettingsMsg(null);
    setSavingSettings(true);
    try {
      const res = await apiFetch<{ settings: ClassSettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          academicYear: academicYear.trim(),
          minAttendanceThreshold: Number(threshold),
        }),
      });
      onSettingsUpdated(res.settings);
      setSettingsMsg('Class attendance settings updated successfully.');
    } catch (err) {
      setSettingsErr(err instanceof ApiError ? err.message : 'Unable to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr(null);
    setPwMsg(null);
    if (newPassword !== confirmPassword) {
      setPwErr('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPwMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwErr(err instanceof ApiError ? err.message : 'Unable to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-[#0F294A]">Institution &amp; Class Scope</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Class assignment and attendance eligibility threshold for this portal
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-4 text-xs bg-slate-50 border border-slate-200 rounded-md p-4">
          <div>
            <dt className="text-slate-500">College</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{settings.collegeName}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Department</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{settings.department}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Year</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">{settings.year}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Section</dt>
            <dd className="font-semibold text-slate-900 mt-0.5">Section {settings.section}</dd>
          </div>
        </dl>

        {settingsErr && (
          <div className="px-3.5 py-2.5 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {settingsErr}
          </div>
        )}
        {settingsMsg && (
          <div className="px-3.5 py-2.5 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {settingsMsg}
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Academic Year
            </label>
            <input
              type="text"
              required
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2026-2027"
              className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Minimum Attendance Eligibility Threshold (%)
            </label>
            <input
              type="number"
              required
              min={1}
              max={100}
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Students below this percentage are automatically flagged in red as Not Eligible.
            </p>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A8A] disabled:opacity-60 rounded-md"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-[#0F294A]">Administrator Security</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Signed in as {user?.fullName} ({user?.email})
          </p>
        </div>

        {user?.id === 0 ? (
          <div className="p-4 rounded-md bg-sky-50 border border-sky-200 text-xs text-slate-700 leading-relaxed">
            Your administrator login is configured via environment Secrets (`ADMIN_PASSWORD`). To
            change it, update the `ADMIN_PASSWORD` secret in your project environment settings.
          </div>
        ) : (
          <>
            {pwErr && (
              <div className="px-3.5 py-2.5 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {pwErr}
              </div>
            )}
            {pwMsg && (
              <div className="px-3.5 py-2.5 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {pwMsg}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password (min. 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <button
                type="submit"
                disabled={savingPassword}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A8A] disabled:opacity-60 rounded-md"
              >
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
