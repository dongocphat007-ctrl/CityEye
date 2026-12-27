import axios, { AxiosError } from 'axios';
import type { Role } from '../types';

const TOKEN_KEY = 'cityeye_token';
export const UNAUTHORIZED_EVENT = 'cityeye:unauthorized';
const VALID_ROLES: Role[] = ['CITIZEN', 'LEADER', 'OFFICER', 'SUPERVISOR', 'ADMIN'];

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export interface DecodedJwtPayload {
  sub?: number;
  role?: Role;
  exp?: number;
  iat?: number;
}

export function decodeJwtPayload(token: string): DecodedJwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded)) as DecodedJwtPayload;
  } catch {
    return null;
  }
}

export function getTokenRole(token: string | null): Role | null {
  if (!token) return null;
  const payload = decodeJwtPayload(token);
  if (!payload || !payload.role) return null;
  return VALID_ROLES.includes(payload.role) ? payload.role : null;
}

export function getTokenExpirationMs(token: string): number | null {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number') return null;
  return payload.exp * 1000;
}

export function isTokenExpired(token: string): boolean {
  const expMs = getTokenExpirationMs(token);
  if (expMs === null) return true;
  return expMs <= Date.now();
}

export function notifyUnauthorized(reason?: string): void {
  setStoredToken(null);
  window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT, { detail: { reason } }));
}

const VITE_ENV = (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env;
const API_BASE_URL = (VITE_ENV?.VITE_API_BASE_URL?.trim() || '/api').replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    if (isTokenExpired(token)) {
      notifyUnauthorized('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
      return Promise.reject(new Error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.'));
    }
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string }>) => {
    const status = error.response?.status;
    const url = error.config?.url ?? '';
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isAuthAttempt && getStoredToken()) {
      const msg =
        error.response?.data?.error ||
        'Phiên đăng nhập đã hết hạn hoặc không hợp lệ, vui lòng đăng nhập lại.';
      notifyUnauthorized(msg);
    }
    return Promise.reject(error);
  },
);

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: string; data?: unknown } = {},
): Promise<T> {
  try {
    const payload =
      options.data !== undefined
        ? options.data
        : typeof options.body === 'string'
          ? JSON.parse(options.body)
          : undefined;
    const response = await apiClient.request<T>({
      url: path,
      method: options.method ?? 'GET',
      data: payload,
    });
    return response.data;
  } catch (err) {
    if (err instanceof AxiosError) {
      const serverMsg = (err.response?.data as { error?: string } | undefined)?.error;
      throw new Error(serverMsg || `Lỗi máy chủ (${err.response?.status ?? 'Network'})`);
    }
    throw err;
  }
}
