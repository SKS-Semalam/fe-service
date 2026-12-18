import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type {
  ApiErrorPayload,
  CreateOrderPayload,
  ForgotPasswordResponse,
  HealthResponse,
  ItemPayload,
  ItemResponse,
  ItemsListResponse,
  ItemsQueryParams,
  LoginResponse,
  OrderResponse,
  OrdersListResponse,
  OrdersQueryParams,
  ResetPasswordPayload,
  ResetPasswordResponse,
  UpdateOrderPayload,
} from '@/types/api';

import {
  mockApproveItem,
  mockConfirmPasswordReset,
  mockCreateItem,
  mockCreateOrder,
  mockDeleteItem,
  mockExportManifest,
  mockFetchHealth,
  mockFetchItemById,
  mockFetchItems,
  mockFetchOrderById,
  mockFetchOrders,
  mockLogin,
  mockRequestPasswordReset,
  mockUpdateItem,
  mockUpdateOrder,
} from './mockApi';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000'
).replace(/\/+$/, '');
const USE_MOCK_API = import.meta.env.VITE_MOCK_API === 'true';
const TOKEN_STORAGE_KEY = 'go_saudagar_token';
const USER_STORAGE_KEY = 'go_saudagar_user';

export function getStoredToken(): string | null {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredAuth(token: string, user: { id: string; username: string }): void {
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function getStoredUser(): { id: string; username: string } | null {
  const raw = sessionStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as { id: string; username: string };
  } catch {
    return null;
  }
}

export function clearStoredAuth(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
}

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: Array<{ field: string; message: string }>;
  requestId?: string;

  constructor(
    message: string,
    status: number,
    code = 'UNKNOWN_ERROR',
    details?: Array<{ field: string; message: string }>,
    requestId?: string
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let onUnauthorizedCallback: (() => void) | null = null;
export function registerUnauthorizedHandler(cb: () => void): void {
  onUnauthorizedCallback = cb;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorPayload | Blob>) => {
    const status = error.response?.status ?? 0;
    let payload: ApiErrorPayload['error'] | undefined;

    const rawData = error.response?.data;
    if (rawData instanceof Blob) {
      try {
        const text = await rawData.text();
        const parsed = JSON.parse(text) as Partial<ApiErrorPayload>;
        payload = parsed.error;
      } catch {
        payload = undefined;
      }
    } else if (rawData && typeof rawData === 'object' && 'error' in rawData) {
      payload = rawData.error;
    }

    if (status === 401 && !error.config?.url?.includes('/auth/')) {
      clearStoredAuth();
      onUnauthorizedCallback?.();
    }

    const message =
      payload?.message ||
      (error.code === 'ECONNABORTED'
        ? 'Permintaan timeout. Server sedang bangun, silakan coba lagi.'
        : 'Gagal terhubung ke server.');

    return Promise.reject(
      new ApiClientError(
        message,
        status,
        payload?.code || (status === 0 ? 'NETWORK_ERROR' : 'HTTP_ERROR'),
        payload?.details,
        payload?.request_id
      )
    );
  }
);

export async function login(username: string, password: string): Promise<LoginResponse> {
  if (USE_MOCK_API) return mockLogin(username);
  const res = await apiClient.post<LoginResponse>('/auth/login', { username, password });
  return res.data;
}

export async function requestPasswordReset(username: string): Promise<ForgotPasswordResponse> {
  if (USE_MOCK_API) return mockRequestPasswordReset(username);
  const res = await apiClient.post<ForgotPasswordResponse>('/auth/forgot-password', { username });
  return res.data;
}

export async function confirmPasswordReset(
  payload: ResetPasswordPayload
): Promise<ResetPasswordResponse> {
  if (USE_MOCK_API) return mockConfirmPasswordReset(payload);
  const res = await apiClient.post<ResetPasswordResponse>('/auth/reset-password', payload);
  return res.data;
}

export async function fetchHealth(): Promise<HealthResponse> {
  if (USE_MOCK_API) return mockFetchHealth();
  const res = await apiClient.get<HealthResponse>('/health');
  return res.data;
}

export async function fetchItems(params: ItemsQueryParams = {}): Promise<ItemsListResponse> {
  if (USE_MOCK_API) return mockFetchItems(params);
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
  );
  const res = await apiClient.get<ItemsListResponse>('/items', { params: cleanParams });
  return res.data;
}

export async function fetchAllItems(
  params: Omit<ItemsQueryParams, 'page' | 'limit'> = {},
  maxPages = 10
): Promise<ItemsListResponse> {
  const firstPage = await fetchItems({ ...params, page: 1, limit: 100 });
  const totalPages = Math.min(firstPage.meta.total_pages, maxPages);
  if (totalPages <= 1) return firstPage;

  const pageNumbers = Array.from({ length: totalPages - 1 }, (_, idx) => idx + 2);
  const restPages = await Promise.all(
    pageNumbers.map((page) => fetchItems({ ...params, page, limit: 100 }))
  );

  return {
    data: [firstPage.data, ...restPages.map((p) => p.data)].flat(),
    meta: {
      ...firstPage.meta,
      limit: firstPage.meta.total,
    },
    summary: firstPage.summary,
  };
}

export async function fetchItemById(id: string): Promise<ItemResponse> {
  if (USE_MOCK_API) return mockFetchItemById(id);
  const res = await apiClient.get<ItemResponse>(`/items/${id}`);
  return res.data;
}

export async function createItem(payload: ItemPayload): Promise<ItemResponse> {
  if (USE_MOCK_API) return mockCreateItem(payload);
  const res = await apiClient.post<ItemResponse>('/items', payload);
  return res.data;
}

export async function updateItem(id: string, payload: ItemPayload): Promise<ItemResponse> {
  if (USE_MOCK_API) return mockUpdateItem(id, payload);
  const res = await apiClient.put<ItemResponse>(`/items/${id}`, payload);
  return res.data;
}

export async function deleteItem(id: string): Promise<void> {
  if (USE_MOCK_API) return mockDeleteItem(id);
  await apiClient.delete(`/items/${id}`);
}

export async function approveItem(
  id: string,
  confirmHighRisk = false
): Promise<ItemResponse> {
  if (USE_MOCK_API) return mockApproveItem(id, confirmHighRisk);
  const body = confirmHighRisk ? { confirm_high_risk: true } : {};
  const res = await apiClient.post<ItemResponse>(`/items/${id}/approve`, body);
  return res.data;
}

export async function exportManifest(params: {
  format: 'xlsx' | 'csv';
  template?: 'customs' | 'legacy';
  order_id?: string;
  from?: string;
  to?: string;
}): Promise<{ blob: Blob; filename: string }> {
  if (USE_MOCK_API) return mockExportManifest(params);
  const { format, template, order_id, from, to } = params;
  const cleanParams = Object.fromEntries(
    Object.entries({ format, template, order_id, from, to }).filter(
      ([, v]) => v !== undefined && v !== ''
    )
  );
  const res = await apiClient.get<Blob>('/export', {
    params: cleanParams,
    responseType: 'blob',
    timeout: 30000,
  });

  const disposition = res.headers['content-disposition'] as string | undefined;
  let filename = `manifes_${new Date().toISOString().slice(0, 10)}.${params.format}`;
  if (disposition) {
    const match = disposition.match(/filename="?([^"]+)"?/i);
    if (match?.[1]) filename = match[1];
  }

  return { blob: res.data, filename };
}

export async function fetchOrders(params: OrdersQueryParams = {}): Promise<OrdersListResponse> {
  if (USE_MOCK_API) return mockFetchOrders(params);
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
  );
  const res = await apiClient.get<OrdersListResponse>('/orders', { params: cleanParams });
  return res.data;
}

export async function fetchOrderById(id: string): Promise<OrderResponse> {
  if (USE_MOCK_API) return mockFetchOrderById(id);
  const res = await apiClient.get<OrderResponse>(`/orders/${id}`);
  return res.data;
}

export async function createOrder(payload: CreateOrderPayload): Promise<OrderResponse> {
  if (USE_MOCK_API) return mockCreateOrder(payload);
  const res = await apiClient.post<OrderResponse>('/orders', payload);
  return res.data;
}

export async function updateOrder(
  id: string,
  payload: UpdateOrderPayload
): Promise<OrderResponse> {
  if (USE_MOCK_API) return mockUpdateOrder(id, payload);
  const res = await apiClient.patch<OrderResponse>(`/orders/${id}`, payload);
  return res.data;
}
