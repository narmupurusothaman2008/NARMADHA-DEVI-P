import React, { useState } from 'react';
import { Eye, EyeOff, GraduationCap, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { CollegeEmblem } from './SharedUI';
import type { UserRole } from '../shared/types';

export function LoginPage() {
  const { adminConfigured, statusLoading, login, setupAdmin } = useAuth();
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');

  // Standard login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run Admin setup fields
  const [setupFullName, setSetupFullName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campusImgError, setCampusImgError] = useState(false);

  const handleRoleSwitch = (role: UserRole) => {
    setSelectedRole(role);
    setError(null);
    setPassword('');
    setShowPassword(false);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(selectedRole, email.trim(), password);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Please check your connection and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (setupPassword !== setupConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await setupAdmin(setupFullName.trim(), setupEmail.trim(), setupPassword);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to initialize administrator account.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const showFirstRunAdminSetup = selectedRole === 'admin' && !statusLoading && !adminConfigured;

  return (
    <div className="min-h-screen bg-white flex flex-col lg:flex-row">
      {/* Left Institutional Showcase Panel */}
      <div className="lg:w-[46%] xl:w-[48%] bg-[#0F294A] text-white relative flex flex-col justify-between p-8 sm:p-12 overflow-hidden">
        <div className="relative z-10 flex items-center gap-3.5">
          <CollegeEmblem className="w-11 h-11 shrink-0" />
          <div>
            <div className="text-lg font-bold tracking-tight text-white">
              Mahendra Engineering College
            </div>
            <div className="text-xs text-sky-200">
              Department of Information Technology
            </div>
          </div>
        </div>

        <div className="relative z-10 my-10 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wide text-sky-300">
              Second Year – B Section · Academic Attendance Portal
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-white text-balance">
              Student Attendance Management System
            </h1>
            <p className="text-sm sm:text-base text-sky-100/90 max-w-md leading-relaxed">
              Centralized daily attendance tracking, automatic eligibility calculation, and
              department reporting for IT Second Year B Section.
            </p>
          </div>

          {!campusImgError ? (
            <div className="rounded-lg overflow-hidden border border-white/15 bg-[#163661] aspect-16/10 max-w-lg">
              <img
                src="/src/assets/images/college_campus_architecture_1796794156055.jpg"
                alt="Mahendra Engineering College campus building"
                referrerPolicy="no-referrer"
                onError={() => setCampusImgError(true)}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="rounded-lg border border-white/15 bg-[#163661] p-6 max-w-lg">
              <div className="text-sm font-semibold text-white">
                IT – Second Year – B Section
              </div>
              <div className="text-xs text-sky-200 mt-1">
                Verified role-based access for Students, Faculty, and Department Administration.
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-4 pt-2 max-w-lg border-t border-white/15 text-xs">
            <div>
              <div className="text-sky-300 font-medium">Department</div>
              <div className="font-semibold text-white mt-0.5">Information Tech</div>
            </div>
            <div>
              <div className="text-sky-300 font-medium">Class Scope</div>
              <div className="font-semibold text-white mt-0.5">II Year – B Sec</div>
            </div>
            <div>
              <div className="text-sky-300 font-medium">Eligibility Rule</div>
              <div className="font-semibold text-white mt-0.5 font-mono-tabular">80% Minimum</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-sky-200/80">
          Mahendra Engineering College · Department of Information Technology
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-slate-50">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#0F294A]">Portal Sign In</h2>
            <p className="text-xs text-slate-500 mt-1">
              Select your academic role to access your dashboard.
            </p>
          </div>

          {/* Three Separate Role Login Tabs */}
          <div
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg mb-6"
            role="tablist"
            aria-label="Login Role Selection"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === 'student'}
              onClick={() => handleRoleSwitch('student')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                selectedRole === 'student'
                  ? 'bg-[#0F294A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              <span>Student</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === 'faculty'}
              onClick={() => handleRoleSwitch('faculty')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                selectedRole === 'faculty'
                  ? 'bg-[#0F294A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Faculty</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === 'admin'}
              onClick={() => handleRoleSwitch('admin')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                selectedRole === 'admin'
                  ? 'bg-[#0F294A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Admin</span>
            </button>
          </div>

          {/* Role Context Description */}
          <div className="mb-5 px-3.5 py-2.5 rounded-md bg-sky-50 border border-sky-200 text-xs text-slate-700">
            {selectedRole === 'student' && (
              <span>
                <strong className="text-[#0F294A]">Student Login:</strong> View your personal attendance percentage, daily status, and eligibility report.
              </span>
            )}
            {selectedRole === 'faculty' && (
              <span>
                <strong className="text-[#0F294A]">Faculty Login:</strong> Mark daily attendance, update records, and monitor IT II Year B Section percentages.
              </span>
            )}
            {selectedRole === 'admin' && !showFirstRunAdminSetup && (
              <span>
                <strong className="text-[#0F294A]">Admin Login:</strong> Manage students, faculty accounts, attendance records, settings, and exports.
              </span>
            )}
            {showFirstRunAdminSetup && (
              <span>
                <strong className="text-[#0F294A]">First-Run Setup:</strong> Create the initial Administrator account to manage students, faculty, and attendance.
              </span>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 px-3.5 py-2.5 rounded-md bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          {showFirstRunAdminSetup ? (
            <form onSubmit={handleAdminSetupSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Administrator Full Name
                </label>
                <input
                  type="text"
                  required
                  value={setupFullName}
                  onChange={(e) => setSetupFullName(e.target.value)}
                  placeholder="e.g. Dr. R. Karthikeyan"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Administrator Email ID
                </label>
                <input
                  type="email"
                  required
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  placeholder="admin@mahendra.edu.in"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Create Password (min. 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  placeholder="Enter a strong password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#0F294A] hover:bg-[#1E3A8A] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>{submitting ? 'Initializing Account...' : 'Initialize Admin & Continue'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {selectedRole === 'student'
                    ? 'Registered Student Email ID'
                    : selectedRole === 'faculty'
                    ? 'Registered Faculty Email ID'
                    : 'Administrator Email ID'}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    selectedRole === 'student'
                      ? 'student@mahendra.edu.in'
                      : selectedRole === 'faculty'
                      ? 'faculty@mahendra.edu.in'
                      : 'admin@mahendra.edu.in'
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#0F294A] hover:bg-[#1E3A8A] disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Signing In...'
                    : selectedRole === 'student'
                    ? 'Sign In as Student'
                    : selectedRole === 'faculty'
                    ? 'Sign In as Faculty'
                    : 'Sign In as Admin'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
