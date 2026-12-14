import type {
  AssetItem,
  BuyerShowTemplate,
  DiscountInfo,
  ModelGroup,
  OrderRecord,
  PointsLogItem,
  ProfileAnalytics,
  PublicAISettings,
  ReferralSummary,
  ShopBinding,
  TaskItem,
  UploadedImage,
  UserInfo,
} from './types';
import { staticApi } from './staticEngine';

const TOKEN_KEY = 'ecom_studio_token';
const IS_STATIC_MODE = import.meta.env.VITE_STATIC_MODE === 'true';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const resp = await fetch(url, { ...options, headers });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error((data as { error?: string }).error || `请求失败 (${resp.status})`) as Error & {
      status?: number;
    };
    err.status = resp.status;
    throw err;
  }
  return data as T;
}

const serverApi = {
  sendCode: (account: string) =>
    request<{ ok: boolean; message: string; devCode: string }>('/api/auth/send-code', {
      method: 'POST',
      body: JSON.stringify({ account }),
    }),

  login: (payload: { mode: 'phone' | 'email' | 'guest'; account?: string; code?: string; inviteCode?: string }) =>
    request<{ ok: boolean; isNew: boolean; token: string; user: UserInfo }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: UserInfo; pointsLog: PointsLogItem[] }>('/api/auth/me'),

  checkin: () =>
    request<{ ok: boolean; alreadyCheckedIn: boolean; points: number; reward?: number; message: string }>(
      '/api/auth/checkin',
      { method: 'POST' }
    ),

  topupDemo: () =>
    request<{ ok: boolean; points: number; message: string }>('/api/auth/topup-demo', {
      method: 'POST',
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  uploadFiles: async (files: File[]): Promise<UploadedImage[]> => {
    const form = new FormData();
    for (const f of files) {
      form.append('files', f);
    }
    const res = await request<{ ok: boolean; files: UploadedImage[] }>('/api/upload', {
      method: 'POST',
      body: form,
    });
    return res.files;
  },

  importShowcase: (showcaseUrl: string, label?: string) =>
    request<{ ok: boolean; file: UploadedImage }>('/api/upload/from-showcase', {
      method: 'POST',
      body: JSON.stringify({ showcaseUrl, label }),
    }),

  extractLinks: (rawText: string) =>
    request<{
      ok: boolean;
      note: string;
      items: Array<{ id: string; rawInput: string; title: string; sourceMode: string; images: string[] }>;
    }>('/api/links/extract', {
      method: 'POST',
      body: JSON.stringify({ rawText }),
    }),

  createTask: (payload: {
    type: TaskItem['type'];
    title?: string;
    prompt?: string;
    model?: string;
    params?: Record<string, unknown>;
    inputFiles?: string[];
  }) =>
    request<{ ok: boolean; task: TaskItem; remainingPoints: number }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listTasks: (query?: { statusGroup?: string; type?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (query?.statusGroup) sp.set('statusGroup', query.statusGroup);
    if (query?.type) sp.set('type', query.type);
    if (query?.q) sp.set('q', query.q);
    return request<{ tasks: TaskItem[] }>(`/api/tasks?${sp.toString()}`);
  },

  retryTask: (id: string) => request<{ ok: boolean }>(`/api/tasks/${id}/retry`, { method: 'POST' }),

  deleteTask: (id: string) => request<{ ok: boolean }>(`/api/tasks/${id}`, { method: 'DELETE' }),

  listAssets: (query?: { moduleType?: string; favoriteOnly?: boolean; q?: string }) => {
    const sp = new URLSearchParams();
    if (query?.moduleType) sp.set('moduleType', query.moduleType);
    if (query?.favoriteOnly) sp.set('favoriteOnly', '1');
    if (query?.q) sp.set('q', query.q);
    return request<{ assets: AssetItem[] }>(`/api/assets?${sp.toString()}`);
  },

  toggleFavorite: (id: string) =>
    request<{ ok: boolean; is_favorite: number }>(`/api/assets/${id}/favorite`, { method: 'PATCH' }),

  deleteAsset: (id: string) => request<{ ok: boolean }>(`/api/assets/${id}`, { method: 'DELETE' }),

  listModelGroups: () => request<{ groups: ModelGroup[] }>('/api/model-groups'),

  createModelGroup: (payload: { name: string; description?: string; images: string[] }) =>
    request<{ ok: boolean; group: ModelGroup }>('/api/model-groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteModelGroup: (id: string) => request<{ ok: boolean }>(`/api/model-groups/${id}`, { method: 'DELETE' }),

  getSettings: () => request<{ settings: PublicAISettings }>('/api/settings'),

  updateSettings: (payload: Record<string, string>) =>
    request<{ ok: boolean; settings: PublicAISettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  testSettings: (payload: Record<string, string>) =>
    request<{ ok: boolean; message: string }>('/api/settings/test', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  polishPrompt: (prompt: string, contextType: string) =>
    request<{ ok: boolean; polished: string; providerUsed: string }>('/api/ai/polish', {
      method: 'POST',
      body: JSON.stringify({ prompt, contextType }),
    }),

  getDiscount: () => request<{ discount: DiscountInfo }>('/api/points/discount'),

  getPointsLogs: (category = 'all') =>
    request<{ logs: PointsLogItem[] }>(`/api/points/logs?category=${encodeURIComponent(category)}`),

  getProfileAnalytics: (range: '7d' | '30d' | 'month' = '7d') =>
    request<{ analytics: ProfileAnalytics }>(`/api/profile/analytics?range=${range}`),

  listOrders: (query?: { orderType?: string; status?: string }) => {
    const sp = new URLSearchParams();
    if (query?.orderType) sp.set('orderType', query.orderType);
    if (query?.status) sp.set('status', query.status);
    return request<{ orders: OrderRecord[] }>(`/api/orders?${sp.toString()}`);
  },

  rechargePackage: (packageId: string) =>
    request<{ ok: boolean; orderId: string; points: number; added: number; message: string }>('/api/orders/recharge', {
      method: 'POST',
      body: JSON.stringify({ packageId }),
    }),

  getReferrals: () => request<{ referral: ReferralSummary }>('/api/referrals'),

  simulateReferral: () =>
    request<{ ok: boolean; reward: number; points: number; message: string }>('/api/referrals/simulate', {
      method: 'POST',
    }),

  updatePreferences: (patch: { auto_download?: boolean }) =>
    request<{ ok: boolean; auto_download: boolean }>('/api/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  listShops: () => request<{ shops: ShopBinding[] }>('/api/shops'),

  createShop: (payload: { shop_name: string; platform: string; shop_id?: string; role?: 'owner' | 'shared' }) =>
    request<{ ok: boolean; id: string }>('/api/shops', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateShopShared: (id: string, shared_accounts: string[]) =>
    request<{ ok: boolean }>(`/api/shops/${id}/shared`, {
      method: 'PATCH',
      body: JSON.stringify({ shared_accounts }),
    }),

  deleteShop: (id: string) => request<{ ok: boolean }>(`/api/shops/${id}`, { method: 'DELETE' }),

  listBuyerTemplates: () => request<{ templates: BuyerShowTemplate[] }>('/api/buyer-templates'),

  createBuyerTemplate: (payload: { name: string; description?: string; images: string[] }) =>
    request<{ ok: boolean; template: BuyerShowTemplate }>('/api/buyer-templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteBuyerTemplate: (id: string) => request<{ ok: boolean }>(`/api/buyer-templates/${id}`, { method: 'DELETE' }),

  readSkus: (rawText: string) =>
    request<{
      ok: boolean;
      products: Array<{
        productId: string;
        rawInput: string;
        title: string;
        skus: Array<{ skuId: string; label: string; image: string }>;
      }>;
    }>('/api/sku/read', {
      method: 'POST',
      body: JSON.stringify({ rawText }),
    }),

  batchPublishAssets: (ids: string[], status: 'published' | 'partial' | 'unpublished' = 'published') =>
    request<{ ok: boolean; updated: number }>('/api/assets/batch-publish', {
      method: 'POST',
      body: JSON.stringify({ ids, status }),
    }),

  batchDeleteAssets: (ids: string[]) =>
    request<{ ok: boolean; deleted: number }>('/api/assets/batch-delete', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
};

export const api = IS_STATIC_MODE ? staticApi : serverApi;
