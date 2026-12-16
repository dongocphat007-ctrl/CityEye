import axios, { AxiosError } from 'axios';

export function getStoredToken(): string | null {
  return localStorage.getItem('cityeye_token');
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem('cityeye_token', token);
  } else {
    localStorage.removeItem('cityeye_token');
  }
}

export const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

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
