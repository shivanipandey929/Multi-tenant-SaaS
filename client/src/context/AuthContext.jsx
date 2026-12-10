import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  fetchOptionalSession,
  loginUser,
  logoutAllDevices,
  logoutUser,
  registerOrganization,
  updateProfileSettings,
} from '../api/workspaceApi';
import { ROLES } from '../constants/project';

const AuthContext = createContext(null);

function resolveInitialTheme() {
  try {
    const saved = localStorage.getItem('tenantos_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [theme, setTheme] = useState(resolveInitialTheme);

  const applyThemeToDocument = useCallback((nextTheme) => {
    const root = document.documentElement;
    root.classList.toggle('dark', nextTheme === 'dark');
    root.setAttribute('data-theme', nextTheme);
    try {
      localStorage.setItem('tenantos_theme', nextTheme);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme, applyThemeToDocument]);

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      try {
        const data = await fetchOptionalSession();
        if (!cancelled && data) {
          setSession(data);
          const savedLocal = localStorage.getItem('tenantos_theme');
          if (data?.user?.themePreference && !savedLocal) {
            setTheme(data.user.themePreference);
          } else if (data?.user?.themePreference && savedLocal !== data.user.themePreference) {
            setTheme(data.user.themePreference);
          }
        }
      } catch {
        if (!cancelled) {
          setSession(null);
        }
      } finally {
        if (!cancelled) {
          setIsInitializing(false);
        }
      }
    }

    loadSession();

    const handleSessionExpired = () => {
      if (!cancelled) {
        setSession(null);
        queryClient.clear();
      }
    };
    window.addEventListener('tenantos:session-expired', handleSessionExpired);

    return () => {
      cancelled = true;
      window.removeEventListener('tenantos:session-expired', handleSessionExpired);
    };
  }, [queryClient]);

  const login = useCallback(
    async (credentials) => {
      const data = await loginUser(credentials);
      queryClient.clear();
      setSession(data);
      if (data?.user?.themePreference) {
        setTheme(data.user.themePreference);
      }
      return data;
    },
    [queryClient]
  );

  const registerOrg = useCallback(
    async (payload) => {
      const data = await registerOrganization(payload);
      queryClient.clear();
      setSession(data);
      if (data?.user?.themePreference) {
        setTheme(data.user.themePreference);
      }
      return data;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } finally {
      queryClient.clear();
      setSession(null);
    }
  }, [queryClient]);

  const logoutAll = useCallback(async () => {
    try {
      await logoutAllDevices();
    } finally {
      queryClient.clear();
      setSession(null);
    }
  }, [queryClient]);

  const updateSessionUser = useCallback((nextUser) => {
    setSession((prev) => (prev ? { ...prev, user: nextUser } : prev));
    if (nextUser?.themePreference) {
      setTheme(nextUser.themePreference);
    }
  }, []);

  const updateSessionTenant = useCallback((nextTenant) => {
    setSession((prev) => (prev ? { ...prev, tenant: nextTenant } : prev));
  }, []);

  const setThemeChoice = useCallback(
    async (nextTheme) => {
      setTheme(nextTheme);
      applyThemeToDocument(nextTheme);
      if (session?.user) {
        try {
          const data = await updateProfileSettings({ themePreference: nextTheme });
          setSession((prev) => (prev ? { ...prev, user: data.user } : prev));
        } catch {
          // Keep local preference even if offline
        }
      }
    },
    [session, applyThemeToDocument]
  );

  const toggleTheme = useCallback(() => {
    return setThemeChoice(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setThemeChoice]);

  const canEditRecord = useCallback(
    (record) => {
      if (!session?.user || !record) return false;
      if (session.user.role === ROLES.TENANT_ADMIN) return true;
      const userId = String(session.user._id);
      const creatorId = String(record.createdBy?._id || record.createdBy || '');
      const assigneeId = String(record.assignedTo?._id || record.assignedTo || '');
      return creatorId === userId || assigneeId === userId;
    },
    [session]
  );

  const canDeleteRecord = useCallback(
    (record) => {
      if (!session?.user || !record) return false;
      return session.user.role === ROLES.TENANT_ADMIN;
    },
    [session]
  );

  const isAdmin = session?.user?.role === ROLES.TENANT_ADMIN;

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        tenant: session?.tenant || null,
        theme,
        isAuthenticated: Boolean(session?.user),
        isAdmin,
        isInitializing,
        login,
        registerOrg,
        logout,
        logoutAll,
        updateSessionUser,
        updateSessionTenant,
        toggleTheme,
        setThemeChoice,
        canEditRecord,
        canDeleteRecord,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
