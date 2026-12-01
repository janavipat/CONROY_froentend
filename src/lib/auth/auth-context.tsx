"use client";

import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { startPhoneOtp, verifyPhoneOtp, type AuthUser, type AuthMode } from "@/services/auth";
import { SESSION_EXPIRED_EVENT, SESSION_STORAGE_KEY } from "@/services/api";
// Email + password auth (registerWithPassword/loginWithPassword) is commented
// out — phone OTP via WhatsApp is the primary authentication method again.
// Re-enable by restoring this import and the register/login block below.
// import { registerWithPassword, loginWithPassword } from "@/services/auth";

export type { AuthUser };

interface AuthContextValue {
  user: AuthUser | null;
  /** True while the initial session check runs. */
  initializing: boolean;
  /** False when the last OTP was sent in mock/dev mode. */
  isConfigured: boolean;
  /** OTP to enter in mock mode (shown as a hint). */
  demoCode: string;
  sendOtp: (
    phoneE164: string,
    remember: boolean,
    mode?: AuthMode,
    email?: string,
  ) => Promise<{ error: string | null; message?: string }>;
  verifyOtp: (
    phoneE164: string,
    code: string,
    opts?: { mode?: AuthMode; email?: string; fullName?: string },
  ) => Promise<{ error: string | null }>;
  // register: (
  //   opts: { email: string; password: string; phone: string; fullName: string },
  //   remember: boolean,
  // ) => Promise<{ error: string | null }>;
  // login: (email: string, password: string, remember: boolean) => Promise<{ error: string | null }>;
  /** Updates the cached user's name (after a successful profile edit). */
  setUserName: (name: string) => void;
  signOut: () => Promise<void>;
}

const STORAGE_KEY = SESSION_STORAGE_KEY;
const DEFAULT_DEMO = "123456";

const AuthContext = createContext<AuthContextValue | null>(null);

interface StoredSession {
  user: AuthUser;
  token?: string;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [lastSend, setLastSend] = useState<{ mock: boolean; code?: string } | null>(null);
  const remember = useRef(true);

  // Auto-login: restore a stored session on mount.
  useEffect(() => {
    const restore = () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
        if (raw) setUser((JSON.parse(raw) as StoredSession).user);
      } catch {
        /* ignore */
      }
      setInitializing(false);
    };
    restore();
    // The backend rejected the stored session (services/api.ts): sign out.
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  function persistSession(res: { user?: AuthUser; token?: string }, rememberMe: boolean) {
    if (!res.user) return;
    const session: StoredSession = { user: res.user, token: res.token };
    try {
      const store = rememberMe ? window.localStorage : window.sessionStorage;
      store.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      /* ignore */
    }
    setUser(res.user);
  }

  const sendOtp = useCallback(
    async (phoneE164: string, rememberMe: boolean, mode: AuthMode = "signin", email?: string) => {
      remember.current = rememberMe;
      const res = await startPhoneOtp(phoneE164, mode, email);
      if (!res.ok) return { error: res.message };
      setLastSend({ mock: res.mock ?? false, code: res.code });
      return { error: null, message: res.message };
    },
    [],
  );

  const verifyOtp = useCallback(
    async (
      phoneE164: string,
      code: string,
      opts?: { mode?: AuthMode; email?: string; fullName?: string },
    ) => {
      const res = await verifyPhoneOtp(phoneE164, code, opts);
      if (!res.ok || !res.user) return { error: res.message };
      persistSession(res, remember.current);
      return { error: null };
    },
    [],
  );

  // Email + password — commented out alongside the import above. Restore
  // both together to bring this back.
  // const register = useCallback(
  //   async (
  //     opts: { email: string; password: string; phone: string; fullName: string },
  //     rememberMe: boolean,
  //   ) => {
  //     remember.current = rememberMe;
  //     const res = await registerWithPassword(opts);
  //     if (!res.ok || !res.user) return { error: res.message };
  //     persistSession(res, rememberMe);
  //     return { error: null };
  //   },
  //   [],
  // );
  //
  // const login = useCallback(async (email: string, password: string, rememberMe: boolean) => {
  //   remember.current = rememberMe;
  //   const res = await loginWithPassword(email, password);
  //   if (!res.ok || !res.user) return { error: res.message };
  //   persistSession(res, rememberMe);
  //   return { error: null };
  // }, []);

  const setUserName = useCallback((name: string) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, name };
      // Update whichever storage currently holds the session, preserving the token.
      try {
        for (const store of [window.localStorage, window.sessionStorage]) {
          const raw = store.getItem(STORAGE_KEY);
          if (!raw) continue;
          const session = JSON.parse(raw) as StoredSession;
          store.setItem(STORAGE_KEY, JSON.stringify({ ...session, user: next }));
        }
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const signOut = useCallback(async () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        // Before any send we assume live; a mock send flips this to show the hint.
        isConfigured: lastSend ? !lastSend.mock : true,
        demoCode: lastSend?.code ?? DEFAULT_DEMO,
        sendOtp,
        verifyOtp,
        // register,
        // login,
        setUserName,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
