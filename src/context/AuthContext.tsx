import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setInMemoryToken } from '../lib/api';
import type { AuthUser, ClassSettings, UserRole } from '../shared/types';

interface AuthStatusResponse {
  adminConfigured: boolean;
  envAdminActive: boolean;
  settings: ClassSettings;
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  settings: ClassSettings | null;
  adminConfigured: boolean;
  envAdminActive: boolean;
  statusLoading: boolean;
  refreshStatus: () => Promise<void>;
  login: (role: UserRole, email: string, password: string) => Promise<void>;
  setupAdmin: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  setSettings: React.Dispatch<React.SetStateAction<ClassSettings | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [settings, setSettings] = useState<ClassSettings | null>(null);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [envAdminActive, setEnvAdminActive] = useState<boolean>(false);
  const [statusLoading, setStatusLoading] = useState<boolean>(true);

  const refreshStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const data = await apiFetch<AuthStatusResponse>('/api/auth/status');
      setAdminConfigured(data.adminConfigured);
      setEnvAdminActive(data.envAdminActive);
      setSettings(data.settings);
    } catch (err) {
      console.error('Failed to check auth status:', err);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const login = useCallback(async (role: UserRole, email: string, password: string) => {
    const data = await apiFetch<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ role, email, password }),
    });
    setInMemoryToken(data.token);
    setUser(data.user);
    const statusData = await apiFetch<AuthStatusResponse>('/api/auth/status');
    setSettings(statusData.settings);
  }, []);

  const setupAdmin = useCallback(async (fullName: string, email: string, password: string) => {
    const data = await apiFetch<AuthResponse>('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password }),
    });
    setInMemoryToken(data.token);
    setUser(data.user);
    setAdminConfigured(true);
    const statusData = await apiFetch<AuthStatusResponse>('/api/auth/status');
    setSettings(statusData.settings);
  }, []);

  const logout = useCallback(() => {
    setInMemoryToken(null);
    setUser(null);
    void refreshStatus();
  }, [refreshStatus]);

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        adminConfigured,
        envAdminActive,
        statusLoading,
        refreshStatus,
        login,
        setupAdmin,
        logout,
        setSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
