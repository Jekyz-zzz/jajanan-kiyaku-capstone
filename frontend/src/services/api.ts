import axios, { AxiosError, AxiosInstance } from 'axios';

const kiyakuBackendUrl = import.meta.env?.VITE_KIYAKU_BACKEND_URL?.trim().replace(/\/+$/, '');
const kiyakuApiBaseUrl = kiyakuBackendUrl &&
  (kiyakuBackendUrl.endsWith('/api/v1') ? kiyakuBackendUrl : `${kiyakuBackendUrl}/api/v1`);
const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL ||
  import.meta.env?.VITE_API_URL ||
  kiyakuApiBaseUrl ||
  (import.meta.env?.PROD ? '/api/v1' : 'http://localhost:5700/api/v1');

const TOKEN_STORAGE_KEY = 'kiyaku_access_token';

export type UserRole = 'ADMIN_PUSAT' | 'KASIR';

export interface AuthOutlet {
  id: string;
  code: string;
  name: string;
  outletType?: 'CENTRAL' | 'BRANCH';
  isOutletAdmin?: boolean;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleName: string;
  isActive?: boolean;
  outlets: AuthOutlet[];
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorized = handler;
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ success?: boolean; error?: { code?: string; message?: string } }>) => {
    const status = error.response?.status ?? 0;
    const code = error.response?.data?.error?.code ?? (status === 0 ? 'ERR_NETWORK' : 'ERR_API');
    const message =
      error.response?.data?.error?.message ??
      (status === 0
        ? 'Tidak dapat terhubung ke server backend. Pastikan backend berjalan.'
        : error.message || 'Terjadi kesalahan pada server.');

    const reqUrl = error.config?.url ?? '';
    if (status === 401 && !reqUrl.includes('/auth/login') && onUnauthorized) {
      onUnauthorized();
    }

    return Promise.reject(new ApiError(status, code, message));
  }
);

function unwrap<T>(res: { data: { success: boolean; data: T } }): T {
  return res.data.data;
}

export const authApi = {
  async login(email: string, password: string): Promise<{ user: AuthUser; token: string }> {
    const res = await apiClient.post('/auth/login', { email, password });
    return unwrap(res);
  },
  async me(): Promise<AuthUser> {
    const res = await apiClient.get('/auth/me');
    const data = unwrap<AuthUser | { user: AuthUser }>(res);
    return 'user' in data ? data.user : data;
  },
};

export const usersApi = {
  async list(params?: Record<string, string | number | boolean | undefined>) {
    const res = await apiClient.get('/users', { params });
    return unwrap<{ items: any[]; pagination: { total: number; limit: number; offset: number } }>(res);
  },
  async create(payload: {
    name: string;
    email: string;
    password: string;
    roleCode: UserRole;
    isActive?: boolean;
    outlets?: Array<{ outletId: string; isOutletAdmin: boolean }>;
  }) {
    const res = await apiClient.post('/users', payload);
    return unwrap<any>(res);
  },
  async updateStatus(id: string, isActive: boolean) {
    const res = await apiClient.patch(`/users/${id}/status`, { isActive });
    return unwrap<any>(res);
  },
  async assignOutlet(id: string, payload: { outletId: string; isOutletAdmin: boolean }) {
    const res = await apiClient.post(`/users/${id}/outlets`, payload);
    return unwrap<any>(res);
  },
  async updateOutletAdmin(id: string, outletId: string, isOutletAdmin: boolean) {
    const res = await apiClient.patch(`/users/${id}/outlets/${outletId}`, { isOutletAdmin });
    return unwrap<any>(res);
  },
  async removeOutlet(id: string, outletId: string) {
    const res = await apiClient.delete(`/users/${id}/outlets/${outletId}`);
    return unwrap<any>(res);
  },
};

export const referencesApi = {
  async categories() {
    const res = await apiClient.get('/references/categories');
    return unwrap<Array<{ id: string; name: string }>>(res);
  },
  async paymentMethods() {
    const res = await apiClient.get('/references/payment-methods');
    return unwrap<Array<{ id: string; code: string; name: string; isActive: boolean }>>(res);
  },
  async salesChannels() {
    const res = await apiClient.get('/references/sales-channels');
    return unwrap<Array<{ id: string; code: string; name: string; isOnline: boolean; isActive: boolean }>>(res);
  },
  async expenseCategories() {
    const res = await apiClient.get('/references/expense-categories');
    return unwrap<Array<{ id: string; name: string; isActive: boolean }>>(res);
  },
};

export const accountsApi = {
  async list() {
    const res = await apiClient.get('/accounts/balances');
    return unwrap<any[]>(res);
  },
  async transactions(accountId: string, params?: Record<string, string | number | undefined>) {
    const res = await apiClient.get(`/accounts/${accountId}/mutations`, { params });
    return unwrap<{ items: any[]; pagination: any }>(res);
  },
};

export const outletsApi = {
  async list(params?: Record<string, string | boolean | undefined>) {
    const res = await apiClient.get('/outlets', { params });
    return unwrap<any[]>(res);
  },
  async getById(id: string) {
    const res = await apiClient.get(`/outlets/${id}`);
    return unwrap<any>(res);
  },
  async create(payload: {
    code?: string;
    name: string;
    outletType: 'CENTRAL' | 'BRANCH';
    address?: string | null;
    isActive?: boolean;
  }) {
    const res = await apiClient.post('/outlets', payload);
    return unwrap<any>(res);
  },
  async update(
    id: string,
    payload: {
      code?: string;
      name?: string;
      outletType?: 'CENTRAL' | 'BRANCH';
      address?: string | null;
      isActive?: boolean;
    }
  ) {
    const res = await apiClient.patch(`/outlets/${id}`, payload);
    return unwrap<any>(res);
  },
  async updateStatus(id: string, isActive: boolean) {
    const res = await apiClient.patch(`/outlets/${id}/status`, { isActive });
    return unwrap<any>(res);
  },
  async remove(id: string) {
    const res = await apiClient.delete(`/outlets/${id}`);
    return unwrap<{ deleted: boolean; id: string }>(res);
  },
};

export const ingredientsApi = {
  async list(params?: Record<string, string | number | boolean | undefined>) {
    const res = await apiClient.get('/ingredients', { params });
    return unwrap<{ items: any[]; pagination: any }>(res);
  },
  async getById(id: string) {
    const res = await apiClient.get(`/ingredients/${id}`);
    return unwrap<any>(res);
  },
  async create(payload: {
    code?: string;
    name: string;
    unit: string;
    latestUnitCost: number | string;
    isActive?: boolean;
  }) {
    const res = await apiClient.post('/ingredients', payload);
    return unwrap<any>(res);
  },
  async update(
    id: string,
    payload: {
      code?: string;
      name?: string;
      unit?: string;
      latestUnitCost?: number | string;
      isActive?: boolean;
    }
  ) {
    const res = await apiClient.patch(`/ingredients/${id}`, payload);
    return unwrap<any>(res);
  },
  async remove(id: string) {
    const res = await apiClient.delete(`/ingredients/${id}`);
    return unwrap<{ deleted: boolean; id: string }>(res);
  },
};

export type ProductItemTypeApi = 'MENU' | 'TOPPING' | 'TAMBAHAN';

export interface ProductApiRecord {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
  sku: string;
  name: string;
  unit: string;
  hppMethod: 'FIXED' | 'CUSTOM';
  itemType: ProductItemTypeApi;
  variant: string | null;
  isActive: boolean;
  prices?: Array<{
    id: string;
    productId: string;
    salesChannelId: string;
    salesChannelCode: string;
    salesChannelName: string;
    isOnline: boolean;
    price: number;
    priceExact: string;
  }>;
}

const VALID_PRODUCT_ITEM_TYPES = new Set<ProductItemTypeApi>(['MENU', 'TOPPING', 'TAMBAHAN']);

export function normalizeProductItemType(value: unknown): ProductItemTypeApi {
  if (typeof value === 'string') {
    const upper = value.trim().toUpperCase() as ProductItemTypeApi;
    if (VALID_PRODUCT_ITEM_TYPES.has(upper)) {
      return upper;
    }
  }
  return 'MENU';
}

export function normalizeProductVariant(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function mapApiProduct(raw: Partial<ProductApiRecord> & Record<string, unknown>): ProductApiRecord {
  return {
    id: String(raw.id ?? ''),
    categoryId: raw.categoryId != null ? String(raw.categoryId) : null,
    categoryName: typeof raw.categoryName === 'string' ? raw.categoryName : null,
    sku: typeof raw.sku === 'string' ? raw.sku : '',
    name: typeof raw.name === 'string' ? raw.name : '',
    unit: typeof raw.unit === 'string' && raw.unit ? raw.unit : 'pcs',
    hppMethod: raw.hppMethod === 'CUSTOM' ? 'CUSTOM' : 'FIXED',
    itemType: normalizeProductItemType(raw.itemType ?? raw.item_type),
    variant: normalizeProductVariant(raw.variant),
    isActive: raw.isActive !== false,
    ...(Array.isArray(raw.prices) ? { prices: raw.prices } : {}),
  };
}

export const productsApi = {
  async list(params?: Record<string, string | number | boolean | undefined>) {
    const res = await apiClient.get('/products', { params });
    const data = unwrap<{ items: Array<Partial<ProductApiRecord> & Record<string, unknown>>; pagination: Record<string, unknown> }>(res);
    return {
      ...data,
      items: Array.isArray(data.items) ? data.items.map(mapApiProduct) : [],
    };
  },
  async getById(id: string) {
    const res = await apiClient.get(`/products/${id}`);
    return mapApiProduct(unwrap<Partial<ProductApiRecord> & Record<string, unknown>>(res));
  },
  async create(payload: {
    sku?: string;
    name: string;
    categoryId?: string;
    categoryName?: string;
    unit?: string;
    hppMethod?: 'FIXED' | 'CUSTOM';
    itemType?: ProductItemTypeApi;
    variant?: string | null;
    isActive?: boolean;
    prices?: Array<{ salesChannelCode: string; price: number | string }>;
  }) {
    const res = await apiClient.post('/products', payload);
    return mapApiProduct(unwrap<Partial<ProductApiRecord> & Record<string, unknown>>(res));
  },
  async update(
    id: string,
    payload: {
      sku?: string;
      name?: string;
      categoryId?: string | null;
      categoryName?: string;
      unit?: string;
      hppMethod?: 'FIXED' | 'CUSTOM';
      itemType?: ProductItemTypeApi;
      variant?: string | null;
      isActive?: boolean;
      prices?: Array<{ salesChannelCode: string; price: number | string }>;
    }
  ) {
    const res = await apiClient.patch(`/products/${id}`, payload);
    return mapApiProduct(unwrap<Partial<ProductApiRecord> & Record<string, unknown>>(res));
  },
  async updateStatus(id: string, isActive: boolean) {
    const res = await apiClient.patch(`/products/${id}/status`, { isActive });
    return mapApiProduct(unwrap<Partial<ProductApiRecord> & Record<string, unknown>>(res));
  },
  async upsertPrices(id: string, prices: Array<{ salesChannelCode: string; price: number | string }>) {
    const res = await apiClient.put(`/products/${id}/prices`, { prices });
    return unwrap<{ productId: string; prices: any[] }>(res);
  },
  async remove(id: string) {
    const res = await apiClient.delete(`/products/${id}`);
    return unwrap<{ deleted: boolean; id: string }>(res);
  },
  async getPrices(id: string) {
    const res = await apiClient.get(`/products/${id}/prices`);
    return unwrap<{ productId: string; prices: any[] }>(res);
  },
  async getRecipes(id: string) {
    const res = await apiClient.get(`/products/${id}/recipes`);
    return unwrap<{ productId: string; recipes: any[] }>(res);
  },
  async getRecipeDetail(productId: string, recipeId: string) {
    const res = await apiClient.get(`/products/${productId}/recipes/${recipeId}`);
    return unwrap<any>(res);
  },
  async saveActiveRecipe(
    productId: string,
    payload: {
      yieldQuantity: number | string;
      yieldUnit: string;
      batchPackagingCost: number | string;
      batchOperationalCost: number | string;
      items: Array<{ ingredientId: string; quantity: number | string; unit: string }>;
    }
  ) {
    const res = await apiClient.put(`/products/${productId}/recipes/active`, payload);
    return unwrap<any>(res);
  },
  async updateRecipeOverhead(
    productId: string,
    recipeId: string,
    payload: { batchPackagingCost?: string | number; batchOperationalCost?: string | number }
  ) {
    const res = await apiClient.patch(`/products/${productId}/recipes/${recipeId}`, payload);
    return unwrap<any>(res);
  },
  async getCustomComponents(id: string) {
    const res = await apiClient.get(`/products/${id}/custom-components`);
    return unwrap<{ productId: string; components: any[] }>(res);
  },
  async syncCustomComponents(
    id: string,
    components: Array<{
      id?: string;
      ingredientId?: string | null;
      componentName: string;
      unit: string;
      unitCost: number | string;
      isActive?: boolean;
      sortOrder?: number;
    }>
  ) {
    const res = await apiClient.put(`/products/${id}/custom-components`, { components });
    return unwrap<{ productId: string; components: any[] }>(res);
  },
  async getHpp(id: string, date?: string) {
    const res = await apiClient.get(`/products/${id}/hpp`, { params: date ? { date } : undefined });
    return unwrap<any>(res);
  },
};

export const cashSessionsApi = {
  async list(params?: Record<string, string | number | undefined>) {
    const res = await apiClient.get('/cash-sessions', { params });
    return unwrap<{ items: any[]; pagination: any }>(res);
  },
  async current(outletId: string) {
    const res = await apiClient.get('/cash-sessions/current', { params: { outletId } });
    return unwrap<any>(res);
  },
  async open(payload: {
    outletId: string;
    openingCash: string | number;
    openingQris: string | number;
    openingNotes?: string;
  }) {
    const res = await apiClient.post('/cash-sessions', payload);
    return unwrap<any>(res);
  },
  async close(
    id: string,
    payload: { actualCash: string | number; actualQris: string | number; closingNotes?: string }
  ) {
    const res = await apiClient.post(`/cash-sessions/${id}/close`, payload);
    return unwrap<any>(res);
  },
};

export const transactionsApi = {
  async list(params?: Record<string, string | number | undefined>) {
    const res = await apiClient.get('/transactions', { params });
    return unwrap<{ items: any[]; pagination: any }>(res);
  },
  async getById(id: string) {
    const res = await apiClient.get(`/transactions/${id}`);
    return unwrap<any>(res);
  },
  async createSale(payload: {
    outletId: string;
    cashSessionId: string;
    salesChannelId: string;
    items: Array<{ productId: string; quantity: string | number; customComponentIds?: string[] }>;
    shippingFee?: string | number;
    shippingSubsidy?: string | number;
    platformFee?: string | number;
    notes?: string;
  }) {
    const res = await apiClient.post('/transactions', payload);
    return unwrap<any>(res);
  },
  async updateSale(
    id: string,
    payload: {
      salesChannelId?: string;
      items?: Array<{ productId: string; quantity: string | number; customComponentIds?: string[] }>;
      shippingFee?: string | number;
      shippingSubsidy?: string | number;
      platformFee?: string | number;
      notes?: string | null;
    }
  ) {
    const res = await apiClient.patch(`/transactions/${id}`, payload);
    return unwrap<any>(res);
  },
  async completeSale(
    id: string,
    payload: { paymentMethodId: string; accountId: string; platformFee?: string | number; notes?: string }
  ) {
    const res = await apiClient.post(`/transactions/${id}/complete`, payload);
    return unwrap<any>(res);
  },
  async cancelSale(id: string) {
    const res = await apiClient.post(`/transactions/${id}/cancel`);
    return unwrap<any>(res);
  },
  async submitCorrection(
    id: string,
    payload: { reason: string; proposedPayload: Record<string, unknown> }
  ) {
    const res = await apiClient.post(`/transactions/${id}/correction-requests`, payload);
    return unwrap<any>(res);
  },
};

export const expensesApi = {
  async list(params?: Record<string, string | number | undefined>) {
    const res = await apiClient.get('/expenses', { params });
    return unwrap<{ items: any[]; pagination: any }>(res);
  },
  async create(payload: {
    outletId: string;
    cashSessionId?: string;
    expenseCategoryId: string;
    fundingSource: 'INTERNAL' | 'EXTERNAL';
    sourceAccountId?: string;
    amount: string | number;
    notes?: string;
    fundingSourceLabel?: string;
    externalReference?: string;
  }) {
    const res = await apiClient.post('/expenses', payload);
    return unwrap<any>(res);
  },
  async complete(id: string) {
    const res = await apiClient.post(`/expenses/${id}/complete`);
    return unwrap<any>(res);
  },
  async cancel(id: string) {
    const res = await apiClient.post(`/expenses/${id}/cancel`);
    return unwrap<any>(res);
  },
};

export const correctionsApi = {
  async list(params?: Record<string, string | number | undefined>) {
    const res = await apiClient.get('/correction-requests', { params });
    return unwrap<{ items: any[]; pagination: any }>(res);
  },
  async getById(id: string) {
    const res = await apiClient.get(`/correction-requests/${id}`);
    return unwrap<any>(res);
  },
  async approve(
    id: string,
    payload?: { reviewNotes?: string; replacementCashSessionId?: string }
  ) {
    const res = await apiClient.post(`/correction-requests/${id}/approve`, payload ?? {});
    return unwrap<any>(res);
  },
  async reject(id: string, payload: { reviewNotes: string }) {
    const res = await apiClient.post(`/correction-requests/${id}/reject`, payload);
    return unwrap<any>(res);
  },
};

export const reportsApi = {
  async dashboard(params?: { startDate?: string; endDate?: string; outletId?: string }) {
    const res = await apiClient.get('/reports/dashboard', { params });
    return unwrap<any>(res);
  },
  async sales(params?: Record<string, string | number | undefined>) {
    const res = await apiClient.get('/reports/sales', { params });
    return unwrap<any>(res);
  },
  async expenses(params?: Record<string, string | number | undefined>) {
    const res = await apiClient.get('/reports/expenses', { params });
    return unwrap<any>(res);
  },
  async daily(params?: { date?: string; outletId?: string }) {
    const res = await apiClient.get('/reports/daily', { params });
    return unwrap<any>(res);
  },
  async financial(params?: Record<string, string | number | undefined>) {
    const res = await apiClient.get('/reports/financial', { params });
    return unwrap<any>(res);
  },
  async hppMargin(params?: { startDate?: string; endDate?: string; outletId?: string }) {
    const res = await apiClient.get('/reports/hpp-margin', { params });
    return unwrap<any>(res);
  },
};

export const aiApi = {
  async ask(payload: { question: string; date?: string; outletId?: string; topic?: 'daily' | 'hpp_and_balance' }) {
    const res = await apiClient.post('/ai/ask', payload, { timeout: 25000 });
    return unwrap<{ answer: string; contextSummary: any }>(res);
  },
};

export interface DrafPesananTopping {
  menu_id: string | null;
  nama?: string | null;
  jumlah: number;
  harga: number | null;
  subtotal: number | null;
  perlu_dicek?: boolean;
  alasan_dicek?: string | null;
}

export interface DrafPesananItem {
  menu_id: string | null;
  nama: string | null;
  jumlah: number;
  varian?: string | null;
  catatan?: string | null;
  teks_asli?: string | null;
  perlu_dicek?: boolean;
  alasan_dicek?: string | null;
  topping?: DrafPesananTopping[];
  harga: number | null;
  harga_dari_topping?: boolean;
  subtotal: number | null;
  total: number | null;
  harga_belum_lengkap?: boolean;
}

export interface DrafPesanan {
  items: DrafPesananItem[];
  tidak_dikenali: Array<string | { teks?: string; [key: string]: unknown }>;
  catatan_umum: string | null;
  model_version: string;
  total: number;
  harga_belum_lengkap: boolean;
}

export const pesananApi = {
  async baca(text: string, outletId?: string) {
    const res = await apiClient.post('/pesanan/baca', {
      text,
      ...(outletId ? { outletId } : {}),
    });
    return unwrap<{ logId: string; draf: DrafPesanan }>(res);
  },
  async simpanHasil(logId: string, payload: { hasilFinal: Record<string, unknown>; notaId?: string }) {
    const res = await apiClient.patch(`/pesanan/baca/${logId}`, payload);
    return unwrap<any>(res);
  },
};

export interface AnalyticsSessionResponse {
  gatewayPath: string;
  expiresAt: string;
}

export const analyticsSessionApi = {
  async createSession() {
    const res = await apiClient.post('/auth/analytics-session', {}, { withCredentials: true });
    return unwrap<AnalyticsSessionResponse>(res);
  },
  async revokeSession() {
    const res = await apiClient.post('/auth/analytics-session/logout', {}, { withCredentials: true });
    return unwrap<{ revoked: boolean }>(res);
  },
};
