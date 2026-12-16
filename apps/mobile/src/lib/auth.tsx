import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, apiRequest, type LoginResponse, type SessionUser } from './api';
import { clearToken, readToken, writeToken } from './storage';
import { useLocale } from './locale';

type AuthStatus = 'loading' | 'signedIn' | 'signedOut' | 'offline';

type AuthContextValue = {
  status: AuthStatus;
  user: SessionUser | null;
  token: string | null;
  authError: string;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      const stored = await readToken();
      if (!stored) {
        if (active) setStatus('signedOut');
        return;
      }
      try {
        const payload = await apiRequest<{ user: SessionUser }>('/api/v1/auth/me', { token: stored });
        if (!payload?.user?.patientProfileId) {
          await clearToken();
          if (active) setStatus('signedOut');
          return;
        }
        if (active) {
          setToken(stored);
          setUser(payload.user);
          setStatus('signedIn');
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          await clearToken();
          setStatus('signedOut');
        } else {
          setToken(stored);
          setAuthError(t('تعذر الاتصال للتحقق من جلستك. أعد المحاولة عند عودة الاتصال.', 'Could not verify your session. Retry when your connection is available.'));
          setStatus('offline');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [t]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      token,
      async signIn(email, password) {
        const payload = await apiRequest<LoginResponse>('/api/v1/auth/login', {
          method: 'POST',
          body: { email: email.trim(), password },
        });
        if (!payload?.token || !payload.user) throw new Error('تعذر بدء الجلسة. حاول مجددًا.');
        if (!payload.user.patientProfileId) {
          await apiRequest('/api/v1/auth/logout', { method: 'POST', token: payload.token }).catch(() => null);
          throw new Error('تطبيق NABD الحالي مخصص لحساب المريض. استخدم موقع الويب لحسابات الأطباء والإدارة.');
        }
        await writeToken(payload.token);
        setToken(payload.token);
        setUser(payload.user);
        setStatus('signedIn');
        setAuthError('');
      },
      async signOut() {
        if (token) {
          await apiRequest('/api/v1/auth/logout', { method: 'POST', token }).catch(() => null);
        }
        await clearToken();
        setToken(null);
        setUser(null);
        setStatus('signedOut');
        setAuthError('');
      },
      async refreshUser() {
        if (!token) return;
        setStatus('loading');
        try {
          const payload = await apiRequest<{ user: SessionUser }>('/api/v1/auth/me', { token });
          if (payload?.user?.patientProfileId) {
            setUser(payload.user);
            setAuthError('');
            setStatus('signedIn');
            return;
          }
          await clearToken();
          setToken(null);
          setUser(null);
          setStatus('signedOut');
        } catch (caught) {
          if (caught instanceof ApiError && caught.status === 401) {
            await clearToken();
            setToken(null);
            setUser(null);
            setStatus('signedOut');
          } else {
            setAuthError(t('تعذر الاتصال للتحقق من جلستك. أعد المحاولة عند عودة الاتصال.', 'Could not verify your session. Retry when your connection is available.'));
            setStatus('offline');
          }
        }
      },
      authError,
    }),
    [authError, status, t, token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
