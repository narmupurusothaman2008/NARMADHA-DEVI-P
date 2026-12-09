import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { EligibilityLabel } from './SharedUI';
import type { StudentRecord } from '../shared/types';

interface StudentFormState {
  fullName: string;
  rollNumber: string;
  email: string;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  password: string;
}

const EMPTY_FORM: StudentFormState = {
  fullName: '',
  rollNumber: '',
  email: '',
  phone: '',
  guardianName: '',
  guardianPhone: '',
  password: '',
};

export function StudentManagementView({
  students,
  threshold,
  canManage,
  onChanged,
}: {
  students: StudentRecord[];
  threshold: number;
  canManage: boolean;
  onChanged: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | 'eligible' | 'below'>('all');

  const [modalMode, setModalMode] = useState<'add' | 'edit' | 'view' | 'delete' | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchesQuery =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q);
      if (!matchesQuery) return false;

      if (eligibilityFilter === 'eligible') {
        return s.totalWorkingDays > 0 && s.attendancePercentage >= threshold;
      }
      if (eligibilityFilter === 'below') {
        return s.totalWorkingDays > 0 && s.attendancePercentage < threshold;
      }
      return true;
    });
  }, [students, search, eligibilityFilter, threshold]);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setSelectedStudent(null);
    setError(null);
    setModalMode('add');
  };

  const openEdit = (s: StudentRecord) => {
    setSelectedStudent(s);
    setForm({
      fullName: s.fullName,
      rollNumber: s.rollNumber,
      email: s.email,
      phone: s.phone,
      guardianName: s.guardianName,
      guardianPhone: s.guardianPhone,
      password: '',
    });
    setError(null);
    setModalMode('edit');
  };

  const openView = (s: StudentRecord) => {
    setSelectedStudent(s);
    setModalMode('view');
  };

  const openDelete = (s: StudentRecord) => {
    setSelectedStudent(s);
    setError(null);
    setModalMode('delete');
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedStudent(null);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (modalMode === 'add') {
        await apiFetch('/api/students', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      } else if (modalMode === 'edit' && selectedStudent) {
        await apiFetch(`/api/students/${selectedStudent.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      }
      await onChanged();
      closeModal();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save student record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedStudent) return;
    setError(null);
    setSaving(true);
    try {
      await apiFetch(`/api/students/${selectedStudent.id}`, { method: 'DELETE' });
      await onChanged();
      closeModal();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete student record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#0F294A]">
            {canManage ? 'Student Management' : 'Class Student Directory'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Information Technology · Second Year – B Section · {students.length} Registered Student
            {students.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or roll number..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setEligibilityFilter('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                eligibilityFilter === 'all'
                  ? 'bg-white text-[#0F294A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setEligibilityFilter('eligible')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                eligibilityFilter === 'eligible'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {threshold}% &amp; Above
            </button>
            <button
              type="button"
              onClick={() => setEligibilityFilter('below')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                eligibilityFilter === 'below'
                  ? 'bg-white text-rose-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Below {threshold}%
            </button>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Student</span>
            </button>
          )}
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {students.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              No students registered in IT Second Year B Section yet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {canManage
                ? 'Click "Add Student" to register the first student with their roll number and login credentials.'
                : 'Students added by the Administrator will appear here.'}
            </p>
            {canManage && (
              <button
                type="button"
                onClick={openAdd}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-xs font-semibold rounded-md transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Register First Student</span>
              </button>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No students match your current search or filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-3 px-4 font-semibold">Roll Number</th>
                  <th className="py-3 px-4 font-semibold">Student Name</th>
                  <th className="py-3 px-4 font-semibold">Email &amp; Phone</th>
                  <th className="py-3 px-4 font-semibold">Guardian</th>
                  <th className="py-3 px-4 font-semibold text-right">Present / Days</th>
                  <th className="py-3 px-4 font-semibold text-right">Attendance %</th>
                  <th className="py-3 px-4 font-semibold">Eligibility</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const isShortage = s.totalWorkingDays > 0 && s.attendancePercentage < threshold;
                  return (
                    <tr
                      key={s.id}
                      className={isShortage ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-slate-50'}
                    >
                      <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#0F294A] whitespace-nowrap">
                        {s.rollNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{s.fullName}</div>
                        <div className="text-xs text-slate-500">
                          IT · II Year – B Sec
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="text-slate-700">{s.email}</div>
                        <div className="text-slate-500 font-mono-tabular">{s.phone}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="text-slate-700">{s.guardianName}</div>
                        <div className="text-slate-500 font-mono-tabular">{s.guardianPhone}</div>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-xs text-right text-slate-700">
                        {s.presentDays} / {s.totalWorkingDays}
                      </td>
                      <td
                        className={`py-3 px-4 font-mono-tabular text-xs font-bold text-right ${
                          isShortage
                            ? 'text-rose-600'
                            : s.totalWorkingDays > 0
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {s.totalWorkingDays > 0 ? `${s.attendancePercentage.toFixed(2)}%` : '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <EligibilityLabel
                          eligible={s.eligible}
                          totalWorkingDays={s.totalWorkingDays}
                        />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openView(s)}
                            title="View student details"
                            className="p-1.5 text-slate-500 hover:text-[#0F294A] hover:bg-slate-100 rounded"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(s)}
                                title="Edit student"
                                className="p-1.5 text-slate-500 hover:text-[#2563EB] hover:bg-sky-50 rounded"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openDelete(s)}
                                title="Delete student"
                                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {(modalMode === 'add' || modalMode === 'edit') && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl p-6 my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-[#0F294A]">
                  {modalMode === 'add' ? 'Register New Student' : 'Edit Student Details'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically assigned to Information Technology · Second Year – B Section
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="e.g. Aaravind Kumar S"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Roll Number
                  </label>
                  <input
                    type="text"
                    required
                    value={form.rollNumber}
                    onChange={(e) => setForm({ ...form, rollNumber: e.target.value.toUpperCase() })}
                    placeholder="e.g. 24ITB001"
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Email ID
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="student@mahendra.edu.in"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.guardianName}
                    onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                    placeholder="Parent / Guardian Name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guardian Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.guardianPhone}
                    onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                    placeholder="9876543211"
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              </div>

              {/* Automatically Assigned Class Details (Read-Only) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    readOnly
                    value="Information Technology"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded-md cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Year</label>
                  <input
                    type="text"
                    readOnly
                    value="Second Year"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded-md cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Section</label>
                  <input
                    type="text"
                    readOnly
                    value="B"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded-md cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {modalMode === 'add'
                    ? 'Login Password (min. 6 characters)'
                    : 'Reset Login Password (leave blank to keep existing)'}
                </label>
                <input
                  type="password"
                  required={modalMode === 'add'}
                  minLength={modalMode === 'add' ? 6 : undefined}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={modalMode === 'add' ? 'Set student portal password' : 'Optional new password'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A8A] disabled:opacity-60 rounded-md"
                >
                  {saving
                    ? 'Saving...'
                    : modalMode === 'add'
                    ? 'Register Student'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Modal */}
      {modalMode === 'view' && selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0F294A]">{selectedStudent.fullName}</h3>
                <p className="text-xs font-mono-tabular text-slate-500">
                  {selectedStudent.rollNumber} · {selectedStudent.department} · {selectedStudent.year} – Section {selectedStudent.section}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-slate-500">Student Email</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{selectedStudent.email}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Student Phone</dt>
                <dd className="font-mono-tabular font-medium text-slate-900 mt-0.5">
                  {selectedStudent.phone}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Guardian Name</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{selectedStudent.guardianName}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Guardian Phone</dt>
                <dd className="font-mono-tabular font-medium text-slate-900 mt-0.5">
                  {selectedStudent.guardianPhone}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Working / Present / Absent</dt>
                <dd className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                  {selectedStudent.totalWorkingDays} / {selectedStudent.presentDays} /{' '}
                  {selectedStudent.absentDays}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Attendance % &amp; Eligibility</dt>
                <dd className="mt-0.5 flex items-center gap-2">
                  <span className="font-mono-tabular font-bold text-slate-900">
                    {selectedStudent.totalWorkingDays > 0
                      ? `${selectedStudent.attendancePercentage.toFixed(2)}%`
                      : '—'}
                  </span>
                  <EligibilityLabel
                    eligible={selectedStudent.eligible}
                    totalWorkingDays={selectedStudent.totalWorkingDays}
                  />
                </dd>
              </div>
            </dl>

            <div className="mt-6 pt-4 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F294A] hover:bg-[#1E3A8A] rounded-md"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {modalMode === 'delete' && selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <h3 className="text-base font-bold text-slate-900">Delete Student Record</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Are you sure you want to remove{' '}
              <strong className="text-slate-900">{selectedStudent.fullName}</strong> (
              <span className="font-mono-tabular">{selectedStudent.rollNumber}</span>)? All
              associated attendance records for this student will also be permanently deleted.
            </p>
            {error && (
              <div className="mt-3 px-3 py-2 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {error}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-60 rounded-md"
              >
                {saving ? 'Deleting...' : 'Delete Student'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
