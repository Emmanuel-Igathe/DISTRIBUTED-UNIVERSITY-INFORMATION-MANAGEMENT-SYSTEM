import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, signInWithGoogleSSO, signOutFirebase, syncUserProfileToFirestore } from '../lib/firebase.ts';
import type { PublicUser, UserRole } from '../shared/types.ts';

interface AuthContextValue {
  user: PublicUser | null;
  token: string | null;
  activeCampusId: string;
  setActiveCampusId: (campusId: string) => void;
  authLoading: boolean;
  loginWithCredentials: (identifier: string, password: string) => Promise<PublicUser>;
  loginWithGoogle: () => Promise<PublicUser>;
  logout: () => Promise<void>;
  apiFetch: <T = unknown>(url: string, options?: RequestInit) => Promise<T>;
  getDashboardHome: (role?: UserRole) => string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getRoleDashboardPath(role?: UserRole): string {
  switch (role) {
    case 'student':
      return '/student/dashboard';
    case 'lecturer':
      return '/lecturer/dashboard';
    case 'university_admin':
      return '/admin/dashboard';
    case 'system_admin':
      return '/system/dashboard';
    default:
      return '/login';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Token kept strictly in React memory (never localStorage/sessionStorage)
  const [user, setUser] = useState<PublicUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [activeCampusId, setActiveCampusId] = useState<string>('campus-a');
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !token) {
        try {
          const idToken = await fbUser.getIdToken();
          const resp = await fetch('/api/auth/firebase-exchange', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          });
          if (resp.ok) {
            const data = (await resp.json()) as { token: string; user: PublicUser };
            setToken(data.token);
            setUser(data.user);
            setActiveCampusId(data.user.campusId || 'campus-a');
          }
        } catch {
          // Wait for explicit sign-in if exchange fails
        }
      }
      setAuthLoading(false);
    });
    return unsub;
  }, [token]);

  const loginWithCredentials = useCallback(async (identifier: string, password: string) => {
    const resp = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Authentication failed.');
    }
    setToken(data.token);
    setUser(data.user);
    setActiveCampusId(data.user.campusId || 'campus-a');
    return data.user as PublicUser;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const { user: fbUser, idToken } = await signInWithGoogleSSO();
    const resp = await fetch('/api/auth/firebase-exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'Google Sign-In verification failed.');
    }
    setToken(data.token);
    setUser(data.user);
    setActiveCampusId(data.user.campusId || 'campus-a');
    await syncUserProfileToFirestore({
      uid: fbUser.uid,
      email: data.user.email,
      displayName: data.user.displayName,
      role: data.user.role,
      campusId: data.user.campusId,
    });
    return data.user as PublicUser;
  }, []);

  const logout = useCallback(async () => {
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network errors during logout
      }
    }
    await signOutFirebase();
    setToken(null);
    setUser(null);
  }, [token]);

  const apiFetch = useCallback(
    async <T = unknown>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      headers.set('X-Campus-Id', activeCampusId);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const resp = await fetch(url, { ...options, headers });
      const contentType = resp.headers.get('content-type') || '';
      if (contentType.includes('text/csv')) {
        if (!resp.ok) throw new Error('Export failed.');
        return (await resp.text()) as unknown as T;
      }
      const data = await resp.json();
      if (!resp.ok) {
        const err = new Error(data.error || 'Request failed') as Error & { status?: number; payload?: unknown };
        err.status = resp.status;
        err.payload = data;
        throw err;
      }
      return data as T;
    },
    [token, activeCampusId],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        activeCampusId,
        setActiveCampusId,
        authLoading,
        loginWithCredentials,
        loginWithGoogle,
        logout,
        apiFetch,
        getDashboardHome: getRoleDashboardPath,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
