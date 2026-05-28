import axios, { AxiosError, AxiosRequestConfig } from 'axios';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

let accessToken: string | null = null;
const TOKEN_KEY = 'engineer_app_token';

if (typeof window !== 'undefined') {
  accessToken = sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  accessToken = token;
  if (typeof window === 'undefined') return;
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export function getToken() {
  return accessToken;
}

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // so refresh cookie travels
});

api.interceptors.request.use((cfg) => {
  if (accessToken) {
    cfg.headers.set('Authorization', `Bearer ${accessToken}`);
  }
  return cfg;
});

let refreshing: Promise<string | null> | null = null;

async function refreshToken(): Promise<string | null> {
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
      const fresh = await refreshToken();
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
    const data = err.response?.data as { error?: string; issues?: { message: string }[] } | undefined;
    if (data?.error) return data.error;
    if (data?.issues?.length) return data.issues.map((i) => i.message).join(', ');
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong';
}
