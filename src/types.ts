export type MainNav = 'create' | 'tasks' | 'history' | 'settings';
export type CreateTab = 'generate' | 'buyer-show' | 'tryon' | 'fission';

export interface UserInfo {
  id: string;
  account: string;
  account_type: string;
  nickname: string;
  points: number;
  level: string;
  last_checkin_date: string | null;
  checkedInToday?: boolean;
  created_at: string;
}

export interface PointsLogItem {
  id: string;
  delta: number;
  reason: string;
  task_id?: string | null;
  created_at: string;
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
  kind: string;
  module_type: string;
  url: string;
  width: number;
  height: number;
  aspect_ratio: string;
  prompt: string;
  caption: string;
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
    | 'buyer_show'
    | 'buyer_show_replica'
    | 'batch_tryon'
    | 'link_fission';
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
