import axios, { AxiosError, AxiosRequestConfig } from 'axios';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

// Token lives in memory — fastest path for every request
let accessToken: string | null = null;

// Keys for persistent storage fallbacks
const SESSION_KEY = 'engineer_app_token';
const ELECTRON_KEY = '__eat'; // electron app token (encrypted)

// Type for the Electron bridge exposed by preload.js
interface ElectronAPI {
  isElectron: boolean;
  encryptToken: (plain: string) => Promise<string>;
  decryptToken: (encoded: string) => Promise<string | null>;
  isEncryptionAvailable: () => Promise<boolean>;
}

function getElectron(): ElectronAPI | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { electronAPI?: ElectronAPI }).electronAPI ?? null;
}

// Called once on app boot. Restores a token from Electron safeStorage
// or sessionStorage so the user stays logged in across refreshes.
export async function initStorage(): Promise<void> {
  if (typeof window === 'undefined') return;

  const electron = getElectron();
  if (electron?.isElectron) {
    const stored = localStorage.getItem(ELECTRON_KEY);
    if (stored) {
      const plain = await electron.decryptToken(stored);
      if (plain) accessToken = plain;
    }
    return;
  }

  accessToken = sessionStorage.getItem(SESSION_KEY);
}

export function setToken(token: string | null) {
  accessToken = token;
  if (typeof window === 'undefined') return;

  const electron = getElectron();
  if (electron?.isElectron) {
    if (token) {
      // fire-and-forget: memory copy is what matters at runtime
      electron.encryptToken(token).then((enc) => localStorage.setItem(ELECTRON_KEY, enc));
    } else {
      localStorage.removeItem(ELECTRON_KEY);
    }
    return;
  }

  if (token) sessionStorage.setItem(SESSION_KEY, token);
  else sessionStorage.removeItem(SESSION_KEY);
}

export function getToken() {
  return accessToken;
}

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

api.interceptors.request.use((cfg) => {
  if (accessToken) {
    cfg.headers.set('Authorization', `Bearer ${accessToken}`);
  }
  return cfg;
});

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshing) return refreshing;

  refreshing = (async () => {
    try {
      const resp = await axios.post(
        `${API_URL}/api/auth/refresh`,
        {},
        { withCredentials: true }
      );
      const next = resp.data?.accessToken as string | undefined;
      if (next) {
        setToken(next);
        return next;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();

  return refreshing;
}

api.interceptors.response.use(
  (r) => r,
  async (err: AxiosError) => {
    const original = err.config as AxiosRequestConfig & { _retried?: boolean };

    if (
      err.response?.status === 401 &&
      original &&
      !original._retried &&
      !original.url?.includes('/api/auth/')
    ) {
      original._retried = true;
      const fresh = await refreshAccessToken();
      if (fresh) {
        original.headers = { ...(original.headers || {}), Authorization: `Bearer ${fresh}` };
        return api(original);
      }
    }

    return Promise.reject(err);
  }
);

export function apiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { error?: string; issues?: { message: string }[] }
      | undefined;
    if (data?.error) return data.error;
    if (data?.issues?.length) return data.issues.map((i) => i.message).join(', ');
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong';
}
