export type MainNav = 'create' | 'tasks' | 'history' | 'settings' | 'profile' | 'recharge' | 'shops';
export type CreateTab = 'generate' | 'buyer-show' | 'fission' | 'tryon' | 'search-material' | 'video';

export interface UserInfo {
  id: string;
  account: string;
  account_type: string;
  nickname: string;
  points: number;
  level: string;
  last_checkin_date: string | null;
  checkedInToday?: boolean;
  referral_code?: string;
  auto_download?: boolean;
  created_at: string;
}

export interface PointsLogItem {
  id: string;
  delta: number;
  category: 'recharge' | 'generate' | 'consume' | 'checkin' | 'invite' | 'refund';
  balance_after?: number;
  reason: string;
  task_id?: string | null;
  created_at: string;
}

export interface DiscountInfo {
  cycleStart: string;
  cycleEnd: string;
  netSpent: number;
  currentRate: number; // e.g. 100 = 无折扣, 98 = 9.8折, 95 = 9.5折
  currentLabel: string;
  nextTierSpent: number | null;
  nextTierLabel: string | null;
  remainingToNext: number;
  tiers: Array<{ threshold: number; rate: number; label: string }>;
}

export interface UploadedImage {
  url: string;
  filename: string;
  originalName: string;
  size?: number;
  width?: number;
  height?: number;
}

export interface AssetItem {
  id: string;
  user_id: string;
  task_id: string;
  kind: 'image' | 'video';
  module_type: string;
  url: string;
  width: number;
  height: number;
  aspect_ratio: string;
  prompt: string;
  caption: string;
  product_id?: string;
  publish_status?: 'unpublished' | 'partial' | 'published';
  is_favorite: number;
  created_at: string;
}

export interface TaskItem {
  id: string;
  user_id: string;
  type:
    | 'free_generate'
    | 'ctr_replica'
    | 'aspect_resize'
    | 'sku_search'
    | 'buyer_show'
    | 'buyer_show_replica'
    | 'batch_tryon'
    | 'link_fission'
    | 'search_material'
    | 'video_gen';
  title: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  provider: string;
  model: string;
  prompt: string;
  params: Record<string, unknown>;
  inputFiles: string[];
  cost_points: number;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
  assets: AssetItem[];
}

export interface ModelGroup {
  id: string;
  user_id: string | null;
  name: string;
  description: string;
  images: string[];
  is_preset: number;
}

export interface BuyerShowTemplate {
  id: string;
  user_id: string | null;
  name: string;
  description: string;
  images: string[];
  is_preset: number;
}

export interface ShopBinding {
  id: string;
  shop_name: string;
  platform: '淘宝' | '天猫' | '抖店' | '小红书';
  shop_id: string;
  role: 'owner' | 'shared';
  owner_account: string;
  shared_accounts: string[];
  status: 'active' | 'expired';
  expires_at: string;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  order_type: 'recharge' | 'shop_subscription';
  title: string;
  amount_cny: number;
  points_base: number;
  points_bonus: number;
  status: 'paid' | 'refunded' | 'closed';
  created_at: string;
}

export interface ReferralSummary {
  referralCode: string;
  referralUrl: string;
  invitedCount: number;
  totalEarnedPoints: number;
  records: Array<{
    id: string;
    invitee_account: string;
    first_recharge_points: number;
    reward_points: number;
    status: string;
    created_at: string;
  }>;
}

export interface ProfileAnalytics {
  overview: {
    tasks7d: number;
    preDeduct7d: number;
    currentPoints: number;
    boundShops: number;
  };
  stats: {
    range: '7d' | '30d' | 'month';
    totalTasks: number;
    deliveredImages: number;
    deliveredVideos: number;
    successRate: number;
    daily: Array<{
      date: string;
      tasks: number;
      images: number;
      videos: number;
      preDeduct: number;
      completed: number;
      failed: number;
    }>;
    byType: Array<{
      type: string;
      count: number;
    }>;
  };
  balanceSummary: {
    totalRecharged: number;
    totalSpent: number;
    recentIncome: number;
  };
}

export interface PublicAISettings {
  provider: 'demo' | 'gemini' | 'openai';
  geminiApiKeyMasked: string;
  hasGeminiKey: boolean;
  geminiImageModel: string;
  geminiTextModel: string;
  openaiApiKeyMasked: string;
  hasOpenaiKey: boolean;
  openaiBaseUrl: string;
  openaiImageModel: string;
  openaiTextModel: string;
}

export interface ShowcaseItem {
  id: string;
  title: string;
  category: string;
  image: string;
  prompt: string;
}
