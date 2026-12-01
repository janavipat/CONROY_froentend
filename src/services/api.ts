import axios from "axios";

/**
 * Pre-configured Axios instance for the backend API. A request interceptor
 * attaches the admin key (from localStorage) to any /admin/* request so the
 * protected admin endpoints authenticate automatically.
 */
export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL || "/api",
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

/** Where AuthProvider keeps the signed-in customer's session ({ user, token }). */
export const SESSION_STORAGE_KEY = "conroy.auth";
/** Fired when the backend rejects the stored session; AuthProvider signs out. */
export const SESSION_EXPIRED_EVENT = "conroy:session-expired";

function storedSessionToken(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY) ?? sessionStorage.getItem(SESSION_STORAGE_KEY);
    const token = raw ? (JSON.parse(raw) as { token?: unknown }).token : null;
    return typeof token === "string" && token ? token : null;
  } catch {
    return null;
  }
}

api.interceptors.request.use((config) => {
  /*
   * The customer's signed session goes with every non-admin request. It used
   * to be stored and never sent, so the backend could only identify customers
   * by a phone number the browser supplied. With it, the server binds the
   * request to the signed-in customer (their orders, addresses, returns).
   */
  if (typeof window !== "undefined" && !(config.url ?? "").includes("/admin") && !config.headers.get("Authorization")) {
    const token = storedSessionToken();
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
  }
  if (
    typeof window !== "undefined" &&
    (config.url ?? "").includes("/admin") &&
    !config.headers.get("x-admin-key")
  ) {
    try {
      const key = localStorage.getItem("conroy.adminKey");
      if (key) config.headers.set("x-admin-key", key);
    } catch {
      /* ignore */
    }
  }
  return config;
});

/*
 * A session the backend rejects (expired, or signed with a rotated secret):
 * drop it and sign the customer out, so they are asked to sign in again
 * instead of every request failing.
 */
api.interceptors.response.use(undefined, (error: unknown) => {
  const e = error as { response?: { status?: number }; config?: { headers?: { get?: (k: string) => unknown } } };
  const sentSession = Boolean(e.config?.headers?.get?.("Authorization"));
  if (typeof window !== "undefined" && e.response?.status === 401 && sentSession) {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  return Promise.reject(error);
});
