import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'server/data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const OUTPUTS_DIR = path.join(DATA_DIR, 'outputs');
export const DB_PATH = path.join(DATA_DIR, 'studio.db');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(OUTPUTS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    account TEXT UNIQUE NOT NULL,
    account_type TEXT NOT NULL DEFAULT 'phone',
    nickname TEXT NOT NULL,
    points INTEGER NOT NULL DEFAULT 200,
    level TEXT NOT NULL DEFAULT '标准会员',
    last_checkin_date TEXT,
    referral_code TEXT,
    auto_download INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS points_log (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    delta INTEGER NOT NULL,
    category TEXT NOT NULL DEFAULT 'generate',
    balance_after INTEGER,
    reason TEXT NOT NULL,
    task_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    progress INTEGER NOT NULL DEFAULT 0,
    provider TEXT NOT NULL DEFAULT 'demo',
    model TEXT NOT NULL DEFAULT 'demo-studio-v1',
    prompt TEXT NOT NULL DEFAULT '',
    params_json TEXT NOT NULL DEFAULT '{}',
    input_files_json TEXT NOT NULL DEFAULT '[]',
    cost_points INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    task_id TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'image',
    module_type TEXT NOT NULL,
    url TEXT NOT NULL,
    local_path TEXT NOT NULL,
    width INTEGER NOT NULL DEFAULT 1024,
    height INTEGER NOT NULL DEFAULT 1365,
    aspect_ratio TEXT NOT NULL DEFAULT '3:4',
    prompt TEXT NOT NULL DEFAULT '',
    caption TEXT NOT NULL DEFAULT '',
    product_id TEXT DEFAULT '',
    publish_status TEXT NOT NULL DEFAULT 'unpublished',
    is_favorite INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS model_groups (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    images_json TEXT NOT NULL DEFAULT '[]',
    is_preset INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS buyer_templates (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    images_json TEXT NOT NULL DEFAULT '[]',
    is_preset INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    order_type TEXT NOT NULL DEFAULT 'recharge',
    title TEXT NOT NULL,
    amount_cny REAL NOT NULL DEFAULT 0,
    points_base INTEGER NOT NULL DEFAULT 0,
    points_bonus INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'paid',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS referrals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    invitee_account TEXT NOT NULL,
    first_recharge_points INTEGER NOT NULL DEFAULT 0,
    reward_points INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT '已发放',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS shops (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    shop_name TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT '淘宝',
    shop_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'owner',
    owner_account TEXT NOT NULL,
    shared_accounts_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'active',
    expires_at TEXT NOT NULL DEFAULT '2027-12-31',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// Safe migrations for existing studio.db files
const safeAlter = (sql: string) => {
  try {
    db.exec(sql);
  } catch {
    // column already exists
  }
};
safeAlter('ALTER TABLE users ADD COLUMN referral_code TEXT');
safeAlter('ALTER TABLE users ADD COLUMN auto_download INTEGER NOT NULL DEFAULT 0');
safeAlter("ALTER TABLE points_log ADD COLUMN category TEXT NOT NULL DEFAULT 'generate'");
safeAlter('ALTER TABLE points_log ADD COLUMN balance_after INTEGER');
safeAlter("ALTER TABLE assets ADD COLUMN product_id TEXT DEFAULT ''");
safeAlter("ALTER TABLE assets ADD COLUMN publish_status TEXT NOT NULL DEFAULT 'unpublished'");

export interface AISettings {
  provider: 'demo' | 'gemini' | 'openai';
  geminiApiKey: string;
  geminiImageModel: string;
  geminiTextModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiImageModel: string;
  openaiTextModel: string;
}

const DEFAULT_SETTINGS: Record<string, string> = {
  provider: process.env.AI_PROVIDER || 'demo',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiImageModel: process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1',
  geminiTextModel: process.env.GEMINI_TEXT_MODEL || 'gemini-4-hydrogen',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  openaiImageModel: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1',
  openaiTextModel: process.env.OPENAI_TEXT_MODEL || 'gpt-4o-mini',
};

const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
  insertSetting.run(k, v);
}

export function getAISettings(): AISettings {
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    map[row.key] = row.value;
  }
  const provider = (['demo', 'gemini', 'openai'].includes(map.provider) ? map.provider : 'demo') as AISettings['provider'];
  return {
    provider,
    geminiApiKey: map.geminiApiKey || '',
    geminiImageModel: map.geminiImageModel || 'gemini-nano-banana-2.1',
    geminiTextModel: map.geminiTextModel || 'gemini-4-hydrogen',
    openaiApiKey: map.openaiApiKey || '',
    openaiBaseUrl: map.openaiBaseUrl || 'https://api.openai.com/v1',
    openaiImageModel: map.openaiImageModel || 'gpt-image-1',
    openaiTextModel: map.openaiTextModel || 'gpt-4o-mini',
  };
}

export function saveAISettings(patch: Partial<AISettings>): AISettings {
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined) {
      upsert.run(k, String(v));
    }
  }
  return getAISettings();
}

// Seed preset model groups
const presetGroups = [
  {
    id: 'preset-korean-commute',
    name: '韩系通勤模特组',
    description: '3 位清冷淡颜亚洲女模，适配西装、衬衫、针织通勤款',
    images: ['/showcase/case-minimal-silver.svg', '/showcase/case-camel-luxe.svg', '/showcase/case-pure-white.svg'],
  },
  {
    id: 'preset-french-dress',
    name: '法式复古连衣裙组',
    description: '3 位温柔氛围感模特，适配碎花裙、针织裙、度假套装',
    images: ['/showcase/case-floral-vintage.svg', '/showcase/case-garden-print.svg', '/showcase/case-riviera-holiday.svg'],
  },
  {
    id: 'preset-sport-active',
    name: '元气运动瑜伽组',
    description: '3 位健康活力身材模特，适配瑜伽服、防晒衣、运动套装',
    images: ['/showcase/case-yoga-latte.svg', '/showcase/case-lake-blue.svg', '/showcase/case-street-black.svg'],
  },
];

const insertPreset = db.prepare(
  'INSERT OR IGNORE INTO model_groups (id, user_id, name, description, images_json, is_preset) VALUES (?, NULL, ?, ?, ?, 1)'
);
for (const g of presetGroups) {
  insertPreset.run(g.id, g.name, g.description, JSON.stringify(g.images));
}

// Seed preset buyer show templates
const presetBuyerTemplates = [
  {
    id: 'preset-buyer-home',
    name: '居家自然光实拍模板',
    description: '3 组温馨室内窗光与开箱角度，高信任度转化',
    images: ['/showcase/case-soft-mist.svg', '/showcase/case-cream-nude.svg', '/showcase/case-pure-white.svg'],
  },
  {
    id: 'preset-buyer-ootd',
    name: '日常 OOTD 街拍买家秀',
    description: '3 组自然出门抓拍视角，适配女装连衣裙/外套',
    images: ['/showcase/case-riviera-holiday.svg', '/showcase/case-garden-print.svg', '/showcase/case-floral-vintage.svg'],
  },
];

const insertBuyerPreset = db.prepare(
  'INSERT OR IGNORE INTO buyer_templates (id, user_id, name, description, images_json, is_preset) VALUES (?, NULL, ?, ?, ?, 1)'
);
for (const t of presetBuyerTemplates) {
  insertBuyerPreset.run(t.id, t.name, t.description, JSON.stringify(t.images));
}
