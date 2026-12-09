import React, { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { CollegeEmblem } from './SharedUI';
import type { AuthUser } from '../shared/types';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function SidebarLayout({
  user,
  navItems,
  activeTab,
  onSelectTab,
  onLogout,
  pageTitle,
  children,
}: {
  user: AuthUser;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onLogout: () => void;
  pageTitle: string;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const roleLabel =
    user.role === 'admin'
      ? 'Administrator Portal'
      : user.role === 'faculty'
      ? 'Faculty Portal'
      : 'Student Portal';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F294A] text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <CollegeEmblem className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white truncate">
              Mahendra Eng. College
            </div>
            <div className="text-[11px] text-sky-200/90 truncate">{roleLabel}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-sky-200 hover:text-white rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-3 border-b border-white/10 bg-white/5">
        <div className="text-[11px] font-medium text-sky-200">Assigned Class</div>
        <div className="text-xs font-semibold text-white mt-0.5">
          IT · Second Year – B Section
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Sidebar Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap text-left ${
                active
                  ? 'bg-[#2563EB] text-white'
                  : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">{user.fullName}</div>
          <div className="text-[11px] text-sky-200/80 truncate">{user.email}</div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-rose-600/90 rounded-md transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-slate-500 hidden sm:block">
                Mahendra Engineering College · Information Technology · II Year B Section
              </div>
              <h1 className="text-base sm:text-lg font-bold text-[#0F294A] truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden md:flex flex-col items-end text-right">
              <span className="text-xs font-semibold text-slate-900">{user.fullName}</span>
              <span className="text-[11px] text-slate-500 capitalize">
                {user.role === 'student' && user.rollNumber
                  ? `${user.rollNumber} · Student`
                  : user.designation
                  ? `${user.designation}`
                  : user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
