import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import { ROLES } from '../constants/project';

const AuthContext = createContext(null);

function resolveInitialTheme() {
  try {
    const saved = localStorage.getItem('tenantos-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function applyThemeToDom(nextTheme) {
  const root = document.documentElement;
  if (nextTheme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.setAttribute('data-theme', nextTheme);
  try {
    localStorage.setItem('tenantos-theme', nextTheme);
  } catch {
    // ignore
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [tenant, setTenant] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [theme, setThemeState] = useState(resolveInitialTheme);

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const setThemeChoice = useCallback(async (nextTheme, syncServer = true) => {
    const valid = nextTheme === 'light' ? 'light' : 'dark';
    setThemeState(valid);
    applyThemeToDom(valid);
    if (syncServer) {
      try {
        await apiClient.patch('/settings/profile', { themePreference: valid });
      } catch {
        // ignore if unauthenticated
      }
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeChoice(theme === 'dark' ? 'light' : 'dark', Boolean(user));
  }, [theme, user, setThemeChoice]);

  const refreshMe = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/auth/session');
      const session = data?.data || data;
      setUser(session?.user || null);
      setTenant(session?.tenant || null);
      if (session?.user?.themePreference === 'light' || session?.user?.themePreference === 'dark') {
        const saved = localStorage.getItem('tenantos-theme');
        if (!saved) {
          setThemeState(session.user.themePreference);
          applyThemeToDom(session.user.themePreference);
        }
      }
    } catch {
      setUser(null);
      setTenant(null);
    } finally {
      setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (payload) => {
    const { data } = await apiClient.post('/auth/login', payload);
    const session = data?.data || data;
    setUser(session.user);
    setTenant(session.tenant);
    return session;
  };

  const registerOrg = async (payload) => {
    const { data } = await apiClient.post('/auth/register', payload);
    const session = data?.data || data;
    setUser(session.user);
    setTenant(session.tenant);
    return session;
  };

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      setUser(null);
      setTenant(null);
    }
  };

  const logoutAll = async () => {
    try {
      await apiClient.post('/auth/logout-all');
    } finally {
      setUser(null);
      setTenant(null);
    }
  };

  const updateSessionUser = useCallback((nextUser) => {
    setUser((prev) => (typeof nextUser === 'function' ? nextUser(prev) : nextUser));
  }, []);

  const updateSessionTenant = useCallback((nextTenant) => {
    setTenant((prev) => (typeof nextTenant === 'function' ? nextTenant(prev) : nextTenant));
  }, []);

  const isAuthenticated = Boolean(user && tenant);
  const isAdmin = user?.role === ROLES.TENANT_ADMIN;

  const canEditRecord = useCallback(
    (record) => {
      if (!user || !record) return false;
      if (user.role === ROLES.TENANT_ADMIN) return true;
      const createdId = record.createdBy?._id || record.createdBy;
      const assignedId = record.assignedTo?._id || record.assignedTo;
      return String(createdId) === String(user._id) || String(assignedId) === String(user._id);
    },
    [user]
  );

  const canDeleteRecord = useCallback(() => isAdmin, [isAdmin]);

  return (
    <AuthContext.Provider
      value={{
        user,
        tenant,
        isAuthenticated,
        isInitializing,
        loading: isInitializing,
        theme,
        setTheme: setThemeChoice,
        setThemeChoice,
        toggleTheme,
        login,
        register: registerOrg,
        registerOrg,
        logout,
        logoutAll,
        refreshMe,
        setUser,
        setTenant,
        updateSessionUser,
        updateSessionTenant,
        isAdmin,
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
