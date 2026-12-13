/**
 * API Service Layer for Jajanan Kiyaku Frontend.
 * Built using Axios with transparent fallback to local illustrative mock data
 * when backend services are not connected.
 */

import axios, { AxiosInstance } from 'axios';
import { OUTLETS, PERIOD_CHART_DATA, RECENT_TRANSACTIONS, AI_INSIGHTS } from '../data/mockData';
import { INITIAL_PRODUCTS, MASTER_INGREDIENTS, ProductItem, IngredientItem } from '../data/productHppData';
import { Period } from '../types/dashboard';

const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL ||
  import.meta.env?.VITE_API_URL ||
  '/api/v1';

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Response interceptor for logging or transformation
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // If backend endpoint is unavailable, we silently handle and fallback to illustrative mock
    return Promise.reject(error);
  }
);

export interface MockApiResponse<T> {
  data: T;
  isMock: boolean;
  status: 'success';
  notice: string;
}

const wrapMock = <T>(data: T): MockApiResponse<T> => ({
  data,
  isMock: true,
  status: 'success',
  notice: 'Data simulasi ilustratif F&B Jajanan Kiyaku (Backend belum terhubung)',
});

export const dashboardService = {
  /**
   * Fetch sales chart data by period
   */
  async getSalesChartData(period: Period = '1M') {
    try {
      const res = await apiClient.get(`/dashboard/sales?period=${period}`);
      return { data: res.data, isMock: false, status: 'success', notice: '' };
    } catch {
      return wrapMock(PERIOD_CHART_DATA[period]);
    }
  },

  /**
   * Fetch recent transactions list
   */
  async getRecentTransactions() {
    try {
      const res = await apiClient.get('/transactions/recent');
      return { data: res.data, isMock: false, status: 'success', notice: '' };
    } catch {
      return wrapMock(RECENT_TRANSACTIONS);
    }
  },

  /**
   * Fetch outlets list
   */
  async getOutlets() {
    try {
      const res = await apiClient.get('/outlets');
      return { data: res.data, isMock: false, status: 'success', notice: '' };
    } catch {
      return wrapMock(OUTLETS);
    }
  },

  /**
   * Fetch AI business insights
   */
  async getAiInsights() {
    try {
      const res = await apiClient.get('/dashboard/ai-insights');
      return { data: res.data, isMock: false, status: 'success', notice: '' };
    } catch {
      return wrapMock(AI_INSIGHTS);
    }
  },
};

export const productHppService = {
  /**
   * Fetch all menu products
   */
  async getProducts(): Promise<MockApiResponse<ProductItem[]>> {
    try {
      const res = await apiClient.get('/products');
      return { data: res.data, isMock: false, status: 'success', notice: '' };
    } catch {
      return wrapMock(INITIAL_PRODUCTS);
    }
  },

  /**
   * Fetch master ingredients
   */
  async getIngredients(): Promise<MockApiResponse<IngredientItem[]>> {
    try {
      const res = await apiClient.get('/ingredients');
      return { data: res.data, isMock: false, status: 'success', notice: '' };
    } catch {
      return wrapMock(MASTER_INGREDIENTS);
    }
  },

  /**
   * Sync price update to POS
   */
  async syncPriceToPos(productId: string, payload: { offlinePrice: number; onlinePrice: number; hpp: number }) {
    try {
      const res = await apiClient.post(`/products/${productId}/sync-pos`, payload);
      return { data: res.data, isMock: false, status: 'success', notice: 'Sinkronisasi berhasil' };
    } catch {
      return wrapMock({
        productId,
        ...payload,
        updatedAt: new Date().toISOString(),
      });
    }
  },
};
