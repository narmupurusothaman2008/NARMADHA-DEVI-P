import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import type { FacultyRecord } from '../shared/types';

interface FacultyFormState {
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  password: string;
}

const DEFAULT_FACULTY_FORM: FacultyFormState = {
  fullName: '',
  email: '',
  phone: '',
  designation: 'Assistant Professor',
  department: 'Information Technology',
  password: '',
};

export function FacultyManagementView({
  faculty,
  onChanged,
}: {
  faculty: FacultyRecord[];
  onChanged: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [modalMode, setModalMode] = useState<'add' | 'edit' | 'view' | 'delete' | null>(null);
  const [selected, setSelected] = useState<FacultyRecord | null>(null);
  const [form, setForm] = useState<FacultyFormState>(DEFAULT_FACULTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faculty.filter(
      (f) =>
        !q ||
        f.fullName.toLowerCase().includes(q) ||
        f.email.toLowerCase().includes(q) ||
        f.designation.toLowerCase().includes(q)
    );
  }, [faculty, search]);

  const openAdd = () => {
    setForm(DEFAULT_FACULTY_FORM);
    setSelected(null);
    setError(null);
    setModalMode('add');
  };

  const openEdit = (f: FacultyRecord) => {
    setSelected(f);
    setForm({
      fullName: f.fullName,
      email: f.email,
      phone: f.phone,
      designation: f.designation,
      department: f.department,
      password: '',
    });
    setError(null);
    setModalMode('edit');
  };

  const openView = (f: FacultyRecord) => {
    setSelected(f);
    setModalMode('view');
  };

  const openDelete = (f: FacultyRecord) => {
    setSelected(f);
    setError(null);
    setModalMode('delete');
  };

  const closeModal = () => {
    setModalMode(null);
    setSelected(null);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (modalMode === 'add') {
        await apiFetch('/api/faculty', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      } else if (modalMode === 'edit' && selected) {
        await apiFetch(`/api/faculty/${selected.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      }
      await onChanged();
      closeModal();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save faculty record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    setError(null);
    setSaving(true);
    try {
      await apiFetch(`/api/faculty/${selected.id}`, { method: 'DELETE' });
      await onChanged();
      closeModal();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete faculty record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#0F294A]">Faculty Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Department of Information Technology · {faculty.length} Registered Faculty Member
            {faculty.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search faculty name or email..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Faculty</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {faculty.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">No faculty members registered yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Register IT faculty accounts so they can log in and mark daily class attendance.
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F294A] hover:bg-[#1E3A8A] text-white text-xs font-semibold rounded-md"
            >
              <Plus className="w-4 h-4" />
              <span>Register First Faculty</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No faculty records match your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-3 px-4 font-semibold">Faculty Name</th>
                  <th className="py-3 px-4 font-semibold">Email ID</th>
                  <th className="py-3 px-4 font-semibold">Phone Number</th>
                  <th className="py-3 px-4 font-semibold">Designation</th>
                  <th className="py-3 px-4 font-semibold">Department</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-semibold text-slate-900">{f.fullName}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{f.email}</td>
                    <td className="py-3 px-4 text-xs font-mono-tabular text-slate-700">{f.phone}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{f.designation}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{f.department}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openView(f)}
                          title="View faculty details"
                          className="p-1.5 text-slate-500 hover:text-[#0F294A] hover:bg-slate-100 rounded"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(f)}
                          title="Edit faculty"
                          className="p-1.5 text-slate-500 hover:text-[#2563EB] hover:bg-sky-50 rounded"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDelete(f)}
                          title="Delete faculty"
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(modalMode === 'add' || modalMode === 'edit') && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-5">
              <h3 className="text-base font-bold text-[#0F294A]">
                {modalMode === 'add' ? 'Register Faculty Member' : 'Edit Faculty Details'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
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
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Faculty Full Name
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g. Prof. S. Divya"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Faculty Email ID
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="faculty@mahendra.edu.in"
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    required
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    required
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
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
                  placeholder={modalMode === 'add' ? 'Set faculty portal password' : 'Optional new password'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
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
                    ? 'Register Faculty'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalMode === 'view' && selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0F294A]">{selected.fullName}</h3>
                <p className="text-xs text-slate-500">{selected.designation}</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="text-slate-500">Email ID</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{selected.email}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Phone Number</dt>
                <dd className="font-mono-tabular font-medium text-slate-900 mt-0.5">
                  {selected.phone}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Department</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{selected.department}</dd>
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

      {modalMode === 'delete' && selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6">
            <h3 className="text-base font-bold text-slate-900">Delete Faculty Account</h3>
            <p className="text-xs text-slate-600 mt-2">
              Are you sure you want to delete <strong className="text-slate-900">{selected.fullName}</strong>?
              They will no longer be able to sign in to the Faculty Portal.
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
                {saving ? 'Deleting...' : 'Delete Faculty'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
