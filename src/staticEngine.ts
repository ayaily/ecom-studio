import type { AssetItem, ModelGroup, PointsLogItem, PublicAISettings, TaskItem, UploadedImage, UserInfo } from './types';

const PREFIX = 'ecom_studio_static_v1_';
const DB_NAME = 'ecom_studio_media_db';
const STORE_NAME = 'images';

// ── IndexedDB image blob store (avoids localStorage 5MB quota limits) ──

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveImageToDB(key: string, dataUrl: string): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(dataUrl, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getImageFromDB(key: string): Promise<string | null> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve((req.result as string) || null);
    req.onerror = () => reject(req.error);
  });
}

const memoryImageCache = new Map<string, string>();

async function resolveDisplayUrl(url: string): Promise<string> {
  if (!url.startsWith('idb://')) return url;
  const cached = memoryImageCache.get(url);
  if (cached) return cached;
  const dataUrl = await getImageFromDB(url);
  if (dataUrl) {
    memoryImageCache.set(url, dataUrl);
    return dataUrl;
  }
  return '';
}

async function storeDataUrl(dataUrl: string): Promise<string> {
  const key = `idb://img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  memoryImageCache.set(key, dataUrl);
  try {
    await saveImageToDB(key, dataUrl);
  } catch {
    // fallback: return dataUrl directly if IndexedDB unavailable
    return dataUrl;
  }
  return key;
}

// ── Local JSON Store Helpers ──

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, val: T) {
  localStorage.setItem(PREFIX + key, JSON.stringify(val));
}

function baseUrlPath(p: string): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const clean = p.replace(/^\/+/, '');
  return `${base}/${clean}`;
}

interface StoredAISettings {
  provider: 'demo' | 'gemini' | 'openai';
  geminiApiKey: string;
  geminiImageModel: string;
  geminiTextModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiImageModel: string;
  openaiTextModel: string;
}

const DEFAULT_AI_SETTINGS: StoredAISettings = {
  provider: 'demo',
  geminiApiKey: '',
  geminiImageModel: 'gemini-nano-banana-2.1',
  geminiTextModel: 'gemini-4-hydrogen',
  openaiApiKey: '',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiImageModel: 'gpt-image-1',
  openaiTextModel: 'gpt-4o-mini',
};

function getStoredSettings(): StoredAISettings {
  return { ...DEFAULT_AI_SETTINGS, ...readJson<Partial<StoredAISettings>>('settings', {}) };
}

function maskKey(k: string): string {
  if (!k) return '';
  if (k.length <= 8) return '••••••';
  return `${k.slice(0, 4)}••••${k.slice(-4)}`;
}

function toPublicSettings(s: StoredAISettings): PublicAISettings {
  return {
    provider: s.provider,
    geminiApiKeyMasked: maskKey(s.geminiApiKey),
    hasGeminiKey: Boolean(s.geminiApiKey),
    geminiImageModel: s.geminiImageModel,
    geminiTextModel: s.geminiTextModel,
    openaiApiKeyMasked: maskKey(s.openaiApiKey),
    hasOpenaiKey: Boolean(s.openaiApiKey),
    openaiBaseUrl: s.openaiBaseUrl,
    openaiImageModel: s.openaiImageModel,
    openaiTextModel: s.openaiTextModel,
  };
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function nowStr(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-3)}`;
}

// ── Canvas Image Processing & Studio Renderer ──

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function getDimensions(aspectRatio: string, quality = '1K'): { width: number; height: number } {
  const scale = quality === '2K' ? 1.2 : 1;
  const map: Record<string, [number, number]> = {
    '1:1': [960, 960],
    '3:4': [900, 1200],
    '4:3': [1200, 900],
    '2:3': [840, 1260],
    '3:2': [1260, 840],
    '9:16': [720, 1280],
    '16:9': [1280, 720],
    '21:9': [1344, 576],
  };
  const [w, h] = map[aspectRatio] || map['3:4'];
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawImageCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const iw = img.naturalWidth || img.width || 600;
  const ih = img.naturalHeight || img.height || 800;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

const PALETTES = [
  { bg1: '#1a1b22', bg2: '#2d2430', accent: '#e5484d', glow: '#f59e0b' },
  { bg1: '#231f1e', bg2: '#3a3029', accent: '#d97757', glow: '#f3d5b5' },
  { bg1: '#171c24', bg2: '#253142', accent: '#60a5fa', glow: '#c4b5fd' },
  { bg1: '#1d221e', bg2: '#2f3d33', accent: '#34d399', glow: '#a7f3d0' },
  { bg1: '#241b24', bg2: '#3d2838', accent: '#f472b6', glow: '#fbcfe8' },
  { bg1: '#26221c', bg2: '#42392c', accent: '#eab308', glow: '#fef08a' },
  { bg1: '#192026', bg2: '#2b3945', accent: '#38bdf8', glow: '#bae6fd' },
  { bg1: '#221c1d', bg2: '#3b262a', accent: '#fb7185', glow: '#fecdd3' },
  { bg1: '#1f1e26', bg2: '#333042', accent: '#a78bfa', glow: '#ddd6fe' },
];

const BUYER_SHOW_SCENES = [
  { label: '自然窗光实拍', note: '质感真的超出预期，细节走线很工整，光线一打超显高级！' },
  { label: '居家开箱视角', note: '刚收到就拆箱拍了一张，实物和详情页几乎没色差，满意～' },
  { label: '桌面近景特写', note: '近看面料/做工都很扎实，摸起来很舒服，会回购！' },
  { label: '日常通勤抓拍', note: '今天穿/用着出门被同事问链接了，版型和配色太绝了。' },
  { label: '午后暖阳氛围', note: '阳光下拍出来特别温柔，随便一拍都很出片，性价比拉满。' },
  { label: '镜前全身实拍', note: '上身很显瘦显气质，尺码标准，日常搭牛仔裤或半裙都好看。' },
  { label: '咖啡馆随手拍', note: '周末和朋友喝咖啡顺手拍的，氛围感拉满，真心推荐入手。' },
  { label: '多角度细节图', note: '特意拍了细节给姐妹们参考，包装用心，物流也挺快的。' },
  { label: '真实回购好评', note: '已经买第二件换色了，平时懒得评价但这款确实值得夸！' },
];

async function renderResizeCanvas(
  sourceUrl: string,
  targetRatio: '3:4' | '1:1',
  layoutMode: 'fidelity' | 'smart'
): Promise<{ dataUrl: string; width: number; height: number }> {
  const width = 1440;
  const height = targetRatio === '3:4' ? 1920 : 1440;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const resolved = await resolveDisplayUrl(sourceUrl);
  const img = await loadImageElement(resolved);

  // Ambient blurred background
  ctx.save();
  ctx.filter = `blur(${layoutMode === 'smart' ? 38 : 26}px) brightness(0.88)`;
  drawImageCover(ctx, img, -40, -40, width + 80, height + 80);
  ctx.restore();

  // Sharp centered foreground
  const pad = layoutMode === 'smart' ? Math.round(width * 0.08) : 0;
  const maxW = width - pad * 2;
  const maxH = height - pad * 2;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scale = Math.min(maxW / iw, maxH / ih);
  const dw = Math.round(iw * scale);
  const dh = Math.round(ih * scale);
  const dx = Math.round((width - dw) / 2);
  const dy = Math.round((height - dh) / 2);

  ctx.save();
  if (layoutMode === 'smart') {
    drawRoundedRect(ctx, dx, dy, dw, dh, 24);
    ctx.clip();
  }
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();

  return { dataUrl: canvas.toDataURL('image/png', 0.92), width, height };
}

async function renderDemoCanvas(options: {
  moduleLabel: string;
  prompt: string;
  aspectRatio: string;
  quality?: string;
  variantIndex: number;
  sourceImages?: string[];
  badgeText?: string;
}): Promise<{ dataUrl: string; width: number; height: number }> {
  const { width, height } = getDimensions(options.aspectRatio, options.quality || '1K');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const p = PALETTES[options.variantIndex % PALETTES.length];

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, p.bg1);
  grad.addColorStop(1, p.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Studio glow orbs
  const g1 = ctx.createRadialGradient(width * 0.28, height * 0.22, 10, width * 0.28, height * 0.22, width * 0.55);
  g1.addColorStop(0, `${p.accent}55`);
  g1.addColorStop(1, `${p.accent}00`);
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, width, height);

  const g2 = ctx.createRadialGradient(width * 0.74, height * 0.74, 10, width * 0.74, height * 0.74, width * 0.48);
  g2.addColorStop(0, `${p.glow}38`);
  g2.addColorStop(1, `${p.glow}00`);
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, width, height);

  // Subtle editorial border
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, width * 0.05, height * 0.04, width * 0.9, height * 0.92, 24);
  ctx.stroke();

  const resolvedImgs: HTMLImageElement[] = [];
  for (const s of (options.sourceImages || []).slice(0, 2)) {
    try {
      const disp = await resolveDisplayUrl(s);
      if (disp) resolvedImgs.push(await loadImageElement(disp));
    } catch {
      // skip unloadable ref
    }
  }

  const badge = options.badgeText || `${options.moduleLabel} · 方案 ${options.variantIndex + 1}`;

  if (resolvedImgs.length === 1) {
    const cw = Math.round(width * 0.74);
    const ch = Math.round(height * 0.62);
    const cx = Math.round((width - cw) / 2);
    const cy = Math.round(height * 0.11);
    ctx.save();
    drawRoundedRect(ctx, cx, cy, cw, ch, 26);
    ctx.clip();
    ctx.filter = `brightness(${0.96 + (options.variantIndex % 3) * 0.04}) saturate(${0.96 + (options.variantIndex % 4) * 0.05})`;
    drawImageCover(ctx, resolvedImgs[0], cx, cy, cw, ch);
    ctx.restore();
  } else if (resolvedImgs.length >= 2) {
    const mw = Math.round(width * 0.68);
    const mh = Math.round(height * 0.62);
    const mx = Math.round(width * 0.12);
    const my = Math.round(height * 0.11);
    ctx.save();
    drawRoundedRect(ctx, mx, my, mw, mh, 26);
    ctx.clip();
    drawImageCover(ctx, resolvedImgs[1], mx, my, mw, mh);
    ctx.restore();

    const iw = Math.round(width * 0.28);
    const ih = Math.round(iw * 1.25);
    const ix = Math.round(width * 0.64);
    const iy = Math.round(height * 0.46);
    ctx.save();
    drawRoundedRect(ctx, ix, iy, iw, ih, 18);
    ctx.clip();
    drawImageCover(ctx, resolvedImgs[0], ix, iy, iw, ih);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, ix, iy, iw, ih, 18);
    ctx.stroke();
  } else {
    // Editorial geometric hero
    const cx = width * 0.16;
    const cy = height * 0.21;
    const cw = width * 0.68;
    const ch = height * 0.47;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, cx, cy, cw, ch, 28);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.4, Math.min(width, height) * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = `${p.accent}40`;
    ctx.fill();
    ctx.strokeStyle = `${p.glow}88`;
    ctx.stroke();

    ctx.fillStyle = '#f4f4f5';
    ctx.font = `600 ${Math.round(width * 0.036)}px -apple-system, "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(badge, width * 0.5, height * 0.57);
  }

  // Bottom frosted info bar
  const bx = Math.round(width * 0.08);
  const by = Math.round(height * 0.8);
  const bw = Math.round(width * 0.84);
  const bh = Math.round(height * 0.12);
  ctx.fillStyle = 'rgba(12,12,16,0.72)';
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, bx, by, bw, bh, 18);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = p.glow;
  ctx.font = `600 ${Math.round(width * 0.023)}px -apple-system, "PingFang SC", sans-serif`;
  ctx.fillText(`${badge} · STUDIO · ${options.aspectRatio}`, bx + width * 0.035, by + bh * 0.42);

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `400 ${Math.round(width * 0.023)}px -apple-system, "PingFang SC", sans-serif`;
  const shortText = (options.prompt || '商业棚拍光影电商主图').trim().slice(0, 38);
  ctx.fillText(shortText + ((options.prompt || '').length > 38 ? '…' : ''), bx + width * 0.035, by + bh * 0.76);

  return { dataUrl: canvas.toDataURL('image/png', 0.92), width, height };
}

// ── Direct Browser AI Calls (Gemini / OpenAI Compatible) ──

async function urlToBase64Png(url: string): Promise<{ data: string; mime_type: string } | null> {
  try {
    const resolved = await resolveDisplayUrl(url);
    if (!resolved) return null;
    if (resolved.startsWith('data:image/png;base64,')) {
      return { data: resolved.split(',')[1], mime_type: 'image/png' };
    }
    const img = await loadImageElement(resolved);
    const canvas = document.createElement('canvas');
    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 800, img.naturalHeight || 800));
    canvas.width = Math.round((img.naturalWidth || 800) * scale);
    canvas.height = Math.round((img.naturalHeight || 800) * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/png');
    return { data: png.split(',')[1], mime_type: 'image/png' };
  } catch {
    return null;
  }
}

async function generateImageBrowser(options: {
  prompt: string;
  aspectRatio: string;
  quality?: string;
  referenceFiles?: string[];
  moduleLabel: string;
  variantIndex: number;
  badgeText?: string;
  overrideModel?: string;
}): Promise<{ dataUrl: string; width: number; height: number; providerUsed: 'demo' | 'gemini' | 'openai' }> {
  const settings = getStoredSettings();
  const effectiveProvider =
    options.overrideModel === 'demo-studio-v1'
      ? 'demo'
      : settings.provider === 'gemini' && settings.geminiApiKey
        ? 'gemini'
        : settings.provider === 'openai' && settings.openaiApiKey
          ? 'openai'
          : 'demo';

  if (effectiveProvider === 'gemini') {
    const model =
      options.overrideModel && options.overrideModel.startsWith('gemini-')
        ? options.overrideModel
        : settings.geminiImageModel || 'gemini-nano-banana-2.1';

    const parts: Array<Record<string, unknown>> = [];
    for (const ref of (options.referenceFiles || []).slice(0, 4)) {
      const encoded = await urlToBase64Png(ref);
      if (encoded) {
        parts.push({ type: 'image', mime_type: encoded.mime_type, data: encoded.data });
      }
    }
    parts.push({ type: 'text', text: options.prompt });

    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': settings.geminiApiKey,
      },
      body: JSON.stringify({
        model,
        input: parts.length === 1 ? options.prompt : parts,
        response_modalities: ['image'],
        response_format: {
          type: 'image',
          aspect_ratio: ['1:1', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9', '21:9'].includes(options.aspectRatio)
            ? options.aspectRatio
            : '3:4',
          image_size: options.quality === '2K' ? '2K' : '1K',
        },
      }),
    });

    if (!resp.ok) {
      const t = await resp.text();
      throw new Error(`Gemini API 错误 (${resp.status}): ${t.slice(0, 180)}`);
    }
    const json = (await resp.json()) as {
      steps?: Array<{ type?: string; content?: Array<{ type?: string; data?: string; mime_type?: string }> }>;
    };
    let b64 = '';
    let mime = 'image/png';
    for (const step of json.steps || []) {
      for (const item of step.content || []) {
        if (item.type === 'image' && item.data) {
          b64 = item.data;
          mime = item.mime_type || 'image/png';
        }
      }
    }
    if (!b64) throw new Error('Gemini 未返回图片数据');
    const dataUrl = `data:${mime};base64,${b64}`;
    const img = await loadImageElement(dataUrl);
    return { dataUrl, width: img.naturalWidth || 1024, height: img.naturalHeight || 1365, providerUsed: 'gemini' };
  }

  if (effectiveProvider === 'openai') {
    const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model =
      options.overrideModel && !options.overrideModel.startsWith('gemini-') && options.overrideModel !== 'demo-studio-v1'
        ? options.overrideModel
        : settings.openaiImageModel || 'gpt-image-1';
    const size =
      options.aspectRatio === '1:1'
        ? '1024x1024'
        : ['4:3', '3:2', '16:9', '21:9'].includes(options.aspectRatio)
          ? '1536x1024'
          : '1024x1536';

    const resp = await fetch(`${baseUrl}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.openaiApiKey}`,
      },
      body: JSON.stringify({ model, prompt: options.prompt, size, n: 1, response_format: 'b64_json' }),
    });
    if (!resp.ok) {
      const t = await resp.text();
      throw new Error(`OpenAI 兼容接口错误 (${resp.status}): ${t.slice(0, 180)}`);
    }
    const json = (await resp.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
    const first = json.data?.[0];
    const dataUrl = first?.b64_json ? `data:image/png;base64,${first.b64_json}` : first?.url || '';
    if (!dataUrl) throw new Error('接口未返回图片数据');
    const img = await loadImageElement(dataUrl);
    return { dataUrl, width: img.naturalWidth || 1024, height: img.naturalHeight || 1536, providerUsed: 'openai' };
  }

  const demo = await renderDemoCanvas({
    moduleLabel: options.moduleLabel,
    prompt: options.prompt,
    aspectRatio: options.aspectRatio,
    quality: options.quality,
    variantIndex: options.variantIndex,
    sourceImages: options.referenceFiles,
    badgeText: options.badgeText,
  });
  return { ...demo, providerUsed: 'demo' };
}

// ── Preset Model Groups ──

function getPresetGroups(): ModelGroup[] {
  return [
    {
      id: 'preset-korean-commute',
      user_id: null,
      name: '韩系通勤模特组',
      description: '3 位清冷淡颜亚洲女模，适配西装、衬衫、针织通勤款',
      images: [
        baseUrlPath('showcase/case-minimal-silver.svg'),
        baseUrlPath('showcase/case-camel-luxe.svg'),
        baseUrlPath('showcase/case-pure-white.svg'),
      ],
      is_preset: 1,
    },
    {
      id: 'preset-french-dress',
      user_id: null,
      name: '法式复古连衣裙组',
      description: '3 位温柔氛围感模特，适配碎花裙、针织裙、度假套装',
      images: [
        baseUrlPath('showcase/case-floral-vintage.svg'),
        baseUrlPath('showcase/case-garden-print.svg'),
        baseUrlPath('showcase/case-riviera-holiday.svg'),
      ],
      is_preset: 1,
    },
    {
      id: 'preset-sport-active',
      user_id: null,
      name: '元气运动瑜伽组',
      description: '3 位健康活力身材模特，适配瑜伽服、防晒衣、运动套装',
      images: [
        baseUrlPath('showcase/case-yoga-latte.svg'),
        baseUrlPath('showcase/case-lake-blue.svg'),
        baseUrlPath('showcase/case-street-black.svg'),
      ],
      is_preset: 1,
    },
  ];
}

// ── Background Browser Task Runner ──

const COST_MAP: Record<string, (p: Record<string, unknown>, inputCount: number) => number> = {
  free_generate: (p) => Math.max(1, Number(p.count) || 1) * 2,
  ctr_replica: (p) => Math.max(1, Array.isArray(p.viralRefs) ? p.viralRefs.length : 1) * Math.max(1, Number(p.countPerViral) || 1) * 2,
  aspect_resize: (_p, n) => Math.max(1, n),
  buyer_show: (p) => Math.max(4, Math.round(((Number(p.count) || 9) / 9) * 12)),
  buyer_show_replica: (p) => Math.max(1, Array.isArray(p.refImgs) ? p.refImgs.length : 1) * 2,
  batch_tryon: (p) =>
    Math.max(1, Array.isArray(p.productImgs) ? p.productImgs.length : 1) *
    Math.max(1, Array.isArray(p.modelImgs) ? p.modelImgs.length : 1) *
    Math.max(1, Number(p.perModelCount) || 1) *
    2,
  link_fission: (p, n) => Math.max(1, Array.isArray(p.selectedImages) ? p.selectedImages.length : n) * 2,
};

const TITLE_PREFIX: Record<string, string> = {
  free_generate: '自由生图',
  ctr_replica: '高点击率复刻',
  aspect_resize: '主图改比例',
  buyer_show: '买家秀生成',
  buyer_show_replica: '买家秀 1:1 复刻',
  batch_tryon: '批量换装',
  link_fission: '链接裂变',
};

function updateStoredTask(taskId: string, patch: Partial<TaskItem>) {
  const tasks = readJson<TaskItem[]>('tasks', []);
  const next = tasks.map((t) => (t.id === taskId ? { ...t, ...patch, updated_at: nowStr() } : t));
  writeJson('tasks', next);
}

function appendStoredAsset(asset: AssetItem) {
  const assets = readJson<AssetItem[]>('assets', []);
  writeJson('assets', [asset, ...assets]);
}

async function runStaticTask(taskId: string) {
  const tasks = readJson<TaskItem[]>('tasks', []);
  const task = tasks.find((t) => t.id === taskId);
  if (!task) return;

  updateStoredTask(taskId, { status: 'running', progress: 10 });

  const params = task.params || {};
  const inputFiles = task.inputFiles || [];

  try {
    interface Job {
      prompt: string;
      aspectRatio: string;
      quality: string;
      refs: string[];
      moduleLabel: string;
      badge: string;
      caption: string;
      isResize?: boolean;
      resizeSource?: string;
      resizeTarget?: '3:4' | '1:1';
      resizeLayout?: 'fidelity' | 'smart';
    }
    const jobs: Job[] = [];

    if (task.type === 'free_generate') {
      const count = Math.min(Math.max(Number(params.count) || 1, 1), 4);
      const aspectRatio = String(params.aspectRatio || '3:4');
      const quality = String(params.quality || '2K');
      for (let i = 0; i < count; i++) {
        jobs.push({
          prompt: task.prompt || '高级感极简电商商品主图，柔和商业棚拍光影',
          aspectRatio,
          quality,
          refs: inputFiles,
          moduleLabel: '自由生图',
          badge: `自由生图 · 方案 ${i + 1}`,
          caption: `自由生图 (${aspectRatio} · ${quality})`,
        });
      }
    } else if (task.type === 'ctr_replica') {
      const viralRefs = (params.viralRefs as string[]) || [];
      const productImgs = (params.productImgs as string[]) || [];
      const countPerViral = Math.min(Math.max(Number(params.countPerViral) || 1, 1), 3);
      const aspectRatio = String(params.aspectRatio || '3:4');
      const quality = String(params.quality || '2K');
      const keepText = Boolean(params.keepText);
      const targets = viralRefs.length > 0 ? viralRefs : [''];
      let idx = 0;
      for (const v of targets) {
        for (let c = 0; c < countPerViral; c++) {
          idx++;
          jobs.push({
            prompt: `电商高点击率爆款主图复刻，保留商品款式不变。${task.prompt || ''}`,
            aspectRatio: aspectRatio === 'sync' ? '3:4' : aspectRatio,
            quality,
            refs: [...productImgs, ...(v ? [v] : [])],
            moduleLabel: '高点击率复刻',
            badge: `高点击率复刻 · 第 ${idx} 张`,
            caption: `爆款复刻方案 ${idx} (${keepText ? '保留文字排版' : '纯净无字'})`,
          });
        }
      }
    } else if (task.type === 'aspect_resize') {
      const targetRatio = params.targetRatio === '1:1' ? '1:1' : '3:4';
      const layoutMode = params.layoutMode === 'smart' ? 'smart' : 'fidelity';
      inputFiles.forEach((src, i) => {
        jobs.push({
          prompt: `主图改比例 ${targetRatio}`,
          aspectRatio: targetRatio,
          quality: '2K',
          refs: [src],
          moduleLabel: '主图改比例',
          badge: `改比例 ${targetRatio} · 图 ${i + 1}`,
          caption: `主图已转换为 ${targetRatio} (${targetRatio === '3:4' ? '1440×1920' : '1440×1440'})`,
          isResize: true,
          resizeSource: src,
          resizeTarget: targetRatio,
          resizeLayout: layoutMode,
        });
      });
    } else if (task.type === 'buyer_show') {
      const count = Math.min(Math.max(Number(params.count) || 9, 1), 9);
      const showMode = params.showMode === 'model' ? '模特买家秀' : '产品买家秀';
      const productName = String(params.productName || '精选商品');
      const aspectRatio = params.aspectRatio === '1:1' ? '1:1' : '3:4';
      for (let i = 0; i < count; i++) {
        const scene = BUYER_SHOW_SCENES[i % BUYER_SHOW_SCENES.length];
        jobs.push({
          prompt: `真实电商${showMode}，商品：${productName}，场景：${scene.label}。${task.prompt || ''}`,
          aspectRatio,
          quality: '1K',
          refs: inputFiles,
          moduleLabel: showMode,
          badge: `${showMode} · ${scene.label}`,
          caption: `【${scene.label}】${scene.note}`,
        });
      }
    } else if (task.type === 'buyer_show_replica') {
      const productImgs = (params.productImgs as string[]) || [];
      const refImgs = (params.refImgs as string[]) || [];
      const aspectRatio = String(params.aspectRatio || '3:4');
      refImgs.forEach((ref, i) => {
        const scene = BUYER_SHOW_SCENES[i % BUYER_SHOW_SCENES.length];
        jobs.push({
          prompt: `买家秀 1:1 复刻实拍风格。${task.prompt || ''}`,
          aspectRatio: aspectRatio === 'follow' ? '3:4' : aspectRatio,
          quality: '1K',
          refs: [...productImgs, ref],
          moduleLabel: '买家秀复刻',
          badge: `买家秀复刻 · 槽位 ${i + 1}`,
          caption: `【1:1 复刻】${scene.note}`,
        });
      });
    } else if (task.type === 'batch_tryon') {
      const productImgs = (params.productImgs as string[]) || [];
      const modelImgs = (params.modelImgs as string[]) || [];
      const perModelCount = Math.min(Math.max(Number(params.perModelCount) || 1, 1), 3);
      const aspectRatio = String(params.aspectRatio || '3:4');
      const tweak = (params.tweak as Record<string, string>) || {};
      for (let pIdx = 0; pIdx < productImgs.length; pIdx++) {
        for (let mIdx = 0; mIdx < modelImgs.length; mIdx++) {
          for (let c = 0; c < perModelCount; c++) {
            jobs.push({
              prompt: `电商虚拟批量换装（${tweak.garmentScope || '整套'} / 背景：${tweak.background || '原样微调'} / 动作：${tweak.pose || '原样微调'}）${tweak.extraNote ? ` ${tweak.extraNote}` : ''}`,
              aspectRatio: aspectRatio === 'auto' ? '3:4' : aspectRatio,
              quality: '2K',
              refs: [productImgs[pIdx], modelImgs[mIdx]],
              moduleLabel: '批量换装',
              badge: `款 ${pIdx + 1} × 模特 ${mIdx + 1}`,
              caption: `批量换装 · 款${pIdx + 1}×模特${mIdx + 1} (${tweak.garmentScope || '整套'} / ${tweak.background || '原样微调'})`,
            });
          }
        }
      }
    } else if (task.type === 'link_fission') {
      const sel = (params.selectedImages as string[]) || inputFiles;
      const aspectRatio = String(params.aspectRatio || '3:4');
      sel.forEach((img, i) => {
        jobs.push({
          prompt: task.prompt || '重绘高级电商主图背景',
          aspectRatio,
          quality: '2K',
          refs: [img],
          moduleLabel: '链接裂变',
          badge: `裂变精修 · 图 ${i + 1}`,
          caption: `链接裂变重绘主图 #${i + 1}`,
        });
      });
    }

    let usedProvider = task.provider;
    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      let outDataUrl = '';
      let width = 1024;
      let height = 1365;

      if (job.isResize && job.resizeSource) {
        await new Promise((r) => setTimeout(r, 250));
        const res = await renderResizeCanvas(job.resizeSource, job.resizeTarget || '3:4', job.resizeLayout || 'fidelity');
        outDataUrl = res.dataUrl;
        width = res.width;
        height = res.height;
      } else {
        if (task.provider === 'demo') {
          await new Promise((r) => setTimeout(r, 380));
        }
        const gen = await generateImageBrowser({
          prompt: job.prompt,
          aspectRatio: job.aspectRatio,
          quality: job.quality,
          referenceFiles: job.refs,
          moduleLabel: job.moduleLabel,
          variantIndex: i,
          badgeText: job.badge,
          overrideModel: task.model,
        });
        outDataUrl = gen.dataUrl;
        width = gen.width;
        height = gen.height;
        usedProvider = gen.providerUsed;
      }

      const storedKey = await storeDataUrl(outDataUrl);
      appendStoredAsset({
        id: uid('ast'),
        user_id: task.user_id,
        task_id: taskId,
        kind: 'image',
        module_type: task.type,
        url: storedKey,
        width,
        height,
        aspect_ratio: job.aspectRatio,
        prompt: job.prompt,
        caption: job.caption,
        is_favorite: 0,
        created_at: nowStr(),
      });

      const pct = Math.min(95, Math.round(((i + 1) / jobs.length) * 90) + 5);
      updateStoredTask(taskId, { status: 'running', progress: pct, provider: usedProvider });
    }

    updateStoredTask(taskId, { status: 'completed', progress: 100, provider: usedProvider });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    updateStoredTask(taskId, { status: 'failed', progress: 100, error_message: msg });
    // Refund points
    const user = readJson<UserInfo | null>('user', null);
    if (user && task.cost_points > 0) {
      user.points += task.cost_points;
      writeJson('user', user);
      const logs = readJson<PointsLogItem[]>('points_log', []);
      writeJson('points_log', [
        { id: uid('pl'), delta: task.cost_points, reason: `任务失败退回积分：${task.title}`, task_id: taskId, created_at: nowStr() },
        ...logs,
      ]);
    }
  }
}

async function hydrateAsset(a: AssetItem): Promise<AssetItem> {
  return { ...a, url: await resolveDisplayUrl(a.url) };
}

// ── Public Static Engine API matching server API ──

export const staticApi = {
  sendCode: async (account: string) => {
    if (!account.trim()) throw new Error('请输入手机号或邮箱');
    return {
      ok: true,
      message: '模拟验证码已发送（在线体验版输入 123456 即可登录）',
      devCode: '123456',
    };
  },

  login: async (payload: { mode: 'phone' | 'email' | 'guest'; account?: string; code?: string; inviteCode?: string }) => {
    let existing = readJson<UserInfo | null>('user', null);
    let isNew = false;

    if (payload.mode !== 'guest') {
      if (!payload.account?.trim()) throw new Error(payload.mode === 'email' ? '请输入邮箱地址' : '请输入手机号');
      if (!payload.code || payload.code.trim().length < 4) throw new Error('请输入验证码（可填 123456）');
    }

    const targetAccount =
      payload.mode === 'guest' ? 'demo-merchant@studio.local' : payload.account!.trim().toLowerCase();

    if (!existing || existing.account !== targetAccount) {
      isNew = true;
      const bonus = payload.inviteCode?.trim() ? 240 : 200;
      existing = {
        id: uid('usr'),
        account: targetAccount,
        account_type: payload.mode,
        nickname:
          payload.mode === 'guest'
            ? '体验商家'
            : payload.mode === 'phone'
              ? `商家_${targetAccount.slice(-4)}`
              : targetAccount.split('@')[0].slice(0, 14),
        points: bonus,
        level: '标准会员',
        last_checkin_date: null,
        checkedInToday: false,
        created_at: nowStr(),
      };
      writeJson('user', existing);
      const logs = readJson<PointsLogItem[]>('points_log', []);
      writeJson('points_log', [
        {
          id: uid('pl'),
          delta: bonus,
          reason: payload.inviteCode?.trim() ? '新用户注册 + 邀请码奖励' : '新用户注册赠送体验积分',
          created_at: nowStr(),
        },
        ...logs,
      ]);
    }

    const token = `static_tk_${existing.id}`;
    return {
      ok: true,
      isNew,
      token,
      user: { ...existing, checkedInToday: existing.last_checkin_date === todayStr() },
    };
  },

  me: async () => {
    const user = readJson<UserInfo | null>('user', null);
    if (!user) throw new Error('未登录');
    const pointsLog = readJson<PointsLogItem[]>('points_log', []);
    return {
      user: { ...user, checkedInToday: user.last_checkin_date === todayStr() },
      pointsLog,
    };
  },

  checkin: async () => {
    const user = readJson<UserInfo | null>('user', null);
    if (!user) throw new Error('请先登录');
    const today = todayStr();
    if (user.last_checkin_date === today) {
      return { ok: true, alreadyCheckedIn: true, points: user.points, message: '今日已签到' };
    }
    user.points += 20;
    user.last_checkin_date = today;
    writeJson('user', user);
    const logs = readJson<PointsLogItem[]>('points_log', []);
    writeJson('points_log', [{ id: uid('pl'), delta: 20, reason: '每日签到奖励', created_at: nowStr() }, ...logs]);
    return { ok: true, alreadyCheckedIn: false, points: user.points, reward: 20, message: '签到成功，获得 +20 积分' };
  },

  topupDemo: async () => {
    const user = readJson<UserInfo | null>('user', null);
    if (!user) throw new Error('请先登录');
    user.points += 100;
    writeJson('user', user);
    const logs = readJson<PointsLogItem[]>('points_log', []);
    writeJson('points_log', [{ id: uid('pl'), delta: 100, reason: '模拟补充体验积分', created_at: nowStr() }, ...logs]);
    return { ok: true, points: user.points, message: '已模拟补充 +100 积分' };
  },

  logout: async () => ({ ok: true }),

  uploadFiles: async (files: File[]): Promise<UploadedImage[]> => {
    const out: UploadedImage[] = [];
    for (const f of files) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(f);
      });
      const img = await loadImageElement(dataUrl);
      const storedKey = await storeDataUrl(dataUrl);
      const displayUrl = await resolveDisplayUrl(storedKey);
      out.push({
        url: displayUrl,
        filename: storedKey,
        originalName: f.name,
        size: f.size,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    }
    return out;
  },

  importShowcase: async (showcaseUrl: string, label?: string) => {
    return {
      ok: true,
      file: {
        url: showcaseUrl,
        filename: `${label || 'case'}.svg`,
        originalName: `${label || 'case'}.svg`,
        width: 600,
        height: 800,
      } as UploadedImage,
    };
  },

  extractLinks: async (rawText: string) => {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (lines.length === 0) throw new Error('请粘贴至少一条商品链接、商品 ID 或图片直链');

    const pool = [
      baseUrlPath('showcase/case-minimal-silver.svg'),
      baseUrlPath('showcase/case-camel-luxe.svg'),
      baseUrlPath('showcase/case-floral-vintage.svg'),
      baseUrlPath('showcase/case-pure-white.svg'),
      baseUrlPath('showcase/case-riviera-holiday.svg'),
      baseUrlPath('showcase/case-yoga-latte.svg'),
    ];

    const items = lines.map((line, i) => {
      const idMatch = line.match(/[?&]id=(\d{6,})/) || line.match(/\b(\d{8,15})\b/);
      const itemId = idMatch ? idMatch[1] : `ITEM${100800 + i}`;
      const isDirect = /^https?:\/\/.+\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(line);
      return {
        id: itemId,
        rawInput: line,
        title: isDirect ? `图片直链素材 #${i + 1}` : `商品素材包 #${itemId}（在线演示素材）`,
        sourceMode: isDirect ? 'direct' : 'mock_fallback',
        images: isDirect ? [line] : [pool[i % pool.length], pool[(i + 1) % pool.length], pool[(i + 2) % pool.length]],
      };
    });

    return { ok: true, note: '已解析素材', items };
  },

  createTask: async (payload: {
    type: TaskItem['type'];
    title?: string;
    prompt?: string;
    model?: string;
    params?: Record<string, unknown>;
    inputFiles?: string[];
  }) => {
    const user = readJson<UserInfo | null>('user', null);
    if (!user) throw new Error('请先登录账号后再继续操作');

    const safeParams = payload.params || {};
    const safeInputs = payload.inputFiles || [];
    const costPoints = (COST_MAP[payload.type] || (() => 2))(safeParams, safeInputs.length);

    if (user.points < costPoints) {
      throw new Error(`积分不足（本次需要 ${costPoints} 点，当前剩余 ${user.points} 点），可在右上角签到或模拟充值积分。`);
    }

    const settings = getStoredSettings();
    const effectiveProvider =
      payload.model === 'demo-studio-v1'
        ? 'demo'
        : settings.provider === 'gemini' && settings.geminiApiKey
          ? 'gemini'
          : settings.provider === 'openai' && settings.openaiApiKey
            ? 'openai'
            : 'demo';

    const taskId = uid('tsk');
    const prefix = TITLE_PREFIX[payload.type] || '创作任务';
    const finalTitle =
      payload.title?.trim() ||
      `${prefix} · ${(payload.prompt || '').trim().slice(0, 22) || new Date().toLocaleTimeString('zh-CN', { hour12: false })}`;

    user.points -= costPoints;
    writeJson('user', user);
    const logs = readJson<PointsLogItem[]>('points_log', []);
    writeJson('points_log', [
      { id: uid('pl'), delta: -costPoints, reason: `提交任务：${finalTitle}`, task_id: taskId, created_at: nowStr() },
      ...logs,
    ]);

    const task: TaskItem = {
      id: taskId,
      user_id: user.id,
      type: payload.type,
      title: finalTitle,
      status: 'pending',
      progress: 0,
      provider: effectiveProvider,
      model:
        payload.model ||
        (effectiveProvider === 'gemini'
          ? settings.geminiImageModel
          : effectiveProvider === 'openai'
            ? settings.openaiImageModel
            : 'demo-studio-v1'),
      prompt: payload.prompt || '',
      params: safeParams,
      inputFiles: safeInputs,
      cost_points: costPoints,
      created_at: nowStr(),
      updated_at: nowStr(),
      assets: [],
    };

    const tasks = readJson<TaskItem[]>('tasks', []);
    writeJson('tasks', [task, ...tasks]);

    setTimeout(() => {
      void runStaticTask(taskId);
    }, 80);

    return { ok: true, task, remainingPoints: user.points };
  },

  listTasks: async (query?: { statusGroup?: string; type?: string; q?: string }) => {
    const tasks = readJson<TaskItem[]>('tasks', []);
    const allAssets = readJson<AssetItem[]>('assets', []);

    const filtered = tasks.filter((t) => {
      if (query?.statusGroup === 'running' && t.status !== 'running') return false;
      if (query?.statusGroup === 'pending' && t.status !== 'pending') return false;
      if (query?.statusGroup === 'finished' && !['completed', 'failed'].includes(t.status)) return false;
      if (query?.type && query.type !== 'all' && t.type !== query.type) return false;
      if (query?.q?.trim()) {
        const kw = query.q.trim().toLowerCase();
        if (!`${t.title} ${t.prompt} ${t.id}`.toLowerCase().includes(kw)) return false;
      }
      return true;
    });

    const hydrated = await Promise.all(
      filtered.map(async (t) => ({
        ...t,
        assets: await Promise.all(allAssets.filter((a) => a.task_id === t.id).map(hydrateAsset)),
      }))
    );

    return { tasks: hydrated };
  },

  retryTask: async (id: string) => {
    updateStoredTask(id, { status: 'pending', progress: 0, error_message: null });
    setTimeout(() => void runStaticTask(id), 80);
    return { ok: true };
  },

  deleteTask: async (id: string) => {
    const tasks = readJson<TaskItem[]>('tasks', []).filter((t) => t.id !== id);
    const assets = readJson<AssetItem[]>('assets', []).filter((a) => a.task_id !== id);
    writeJson('tasks', tasks);
    writeJson('assets', assets);
    return { ok: true };
  },

  listAssets: async (query?: { moduleType?: string; favoriteOnly?: boolean; q?: string }) => {
    const assets = readJson<AssetItem[]>('assets', []).filter((a) => {
      if (query?.moduleType && query.moduleType !== 'all' && a.module_type !== query.moduleType) return false;
      if (query?.favoriteOnly && !a.is_favorite) return false;
      if (query?.q?.trim()) {
        const kw = query.q.trim().toLowerCase();
        if (!`${a.prompt} ${a.caption}`.toLowerCase().includes(kw)) return false;
      }
      return true;
    });
    return { assets: await Promise.all(assets.map(hydrateAsset)) };
  },

  toggleFavorite: async (id: string) => {
    let nextVal = 0;
    const assets = readJson<AssetItem[]>('assets', []).map((a) => {
      if (a.id === id) {
        nextVal = a.is_favorite ? 0 : 1;
        return { ...a, is_favorite: nextVal };
      }
      return a;
    });
    writeJson('assets', assets);
    return { ok: true, is_favorite: nextVal };
  },

  deleteAsset: async (id: string) => {
    writeJson('assets', readJson<AssetItem[]>('assets', []).filter((a) => a.id !== id));
    return { ok: true };
  },

  listModelGroups: async () => {
    const custom = readJson<ModelGroup[]>('model_groups', []);
    return { groups: [...getPresetGroups(), ...custom] };
  },

  createModelGroup: async (payload: { name: string; description?: string; images: string[] }) => {
    if (!payload.name.trim()) throw new Error('请填写模特组名称');
    if (payload.images.length === 0) throw new Error('请至少包含 1 张模特图');
    const group: ModelGroup = {
      id: uid('mg'),
      user_id: 'local',
      name: payload.name.trim(),
      description: payload.description || '',
      images: payload.images.slice(0, 5),
      is_preset: 0,
    };
    const custom = readJson<ModelGroup[]>('model_groups', []);
    writeJson('model_groups', [group, ...custom]);
    return { ok: true, group };
  },

  deleteModelGroup: async (id: string) => {
    writeJson('model_groups', readJson<ModelGroup[]>('model_groups', []).filter((g) => g.id !== id));
    return { ok: true };
  },

  getSettings: async () => ({ settings: toPublicSettings(getStoredSettings()) }),

  updateSettings: async (payload: Record<string, string>) => {
    const cur = getStoredSettings();
    const next: StoredAISettings = {
      ...cur,
      provider: (['demo', 'gemini', 'openai'].includes(payload.provider) ? payload.provider : cur.provider) as StoredAISettings['provider'],
      geminiApiKey: payload.geminiApiKey && !payload.geminiApiKey.includes('••••') ? payload.geminiApiKey.trim() : cur.geminiApiKey,
      geminiImageModel: payload.geminiImageModel || cur.geminiImageModel,
      geminiTextModel: payload.geminiTextModel || cur.geminiTextModel,
      openaiApiKey: payload.openaiApiKey && !payload.openaiApiKey.includes('••••') ? payload.openaiApiKey.trim() : cur.openaiApiKey,
      openaiBaseUrl: payload.openaiBaseUrl || cur.openaiBaseUrl,
      openaiImageModel: payload.openaiImageModel || cur.openaiImageModel,
      openaiTextModel: payload.openaiTextModel || cur.openaiTextModel,
    };
    writeJson('settings', next);
    return { ok: true, settings: toPublicSettings(next) };
  },

  testSettings: async (payload: Record<string, string>) => {
    const cur = getStoredSettings();
    const provider = payload.provider || cur.provider;
    if (provider === 'demo') {
      return { ok: true, message: 'Demo 演示模式运行正常（浏览器本地 Canvas 实时出图与改比例，免 API Key）' };
    }
    if (provider === 'gemini') {
      const key = (payload.geminiApiKey && !payload.geminiApiKey.includes('••••') ? payload.geminiApiKey.trim() : cur.geminiApiKey) || '';
      if (!key) return { ok: false, message: '请先填写 Gemini API Key' };
      try {
        const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ model: payload.geminiTextModel || cur.geminiTextModel, input: 'Reply OK' }),
        });
        if (!resp.ok) return { ok: false, message: `Gemini 返回 HTTP ${resp.status}，请检查 API Key` };
        return { ok: true, message: 'Gemini API 直连成功 ✓' };
      } catch (err) {
        return { ok: false, message: `请求失败：${err instanceof Error ? err.message : String(err)}` };
      }
    }
    if (provider === 'openai') {
      const key = (payload.openaiApiKey && !payload.openaiApiKey.includes('••••') ? payload.openaiApiKey.trim() : cur.openaiApiKey) || '';
      const base = (payload.openaiBaseUrl || cur.openaiBaseUrl).replace(/\/+$/, '');
      if (!key) return { ok: false, message: '请先填写 OpenAI 兼容 API Key' };
      try {
        const resp = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` } });
        if (!resp.ok) return { ok: false, message: `接口返回 HTTP ${resp.status}` };
        return { ok: true, message: `OpenAI 兼容接口连接成功 (${base})` };
      } catch (err) {
        return { ok: false, message: `连接失败（可能受浏览器 CORS 限制）：${err instanceof Error ? err.message : String(err)}` };
      }
    }
    return { ok: false, message: '未知模式' };
  },

  polishPrompt: async (prompt: string, contextType: string) => {
    const settings = getStoredSettings();
    const baseText = prompt.trim();
    const sys =
      '你是资深电商视觉导演。请将需求润色为 70-120 字的高点击率中文电商摄影提示词，包含构图、光影、质感、背景层次，只输出润色后的提示词。';

    if (settings.provider === 'gemini' && settings.geminiApiKey) {
      try {
        const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': settings.geminiApiKey },
          body: JSON.stringify({
            model: settings.geminiTextModel || 'gemini-4-hydrogen',
            system_instruction: sys,
            input: `场景：${contextType}\n需求：${baseText || '高级感电商商品主图'}`,
          }),
        });
        if (resp.ok) {
          const json = (await resp.json()) as {
            steps?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
          };
          const txt = json.steps
            ?.flatMap((s) => s.content || [])
            .filter((c) => c.type === 'text' && c.text)
            .map((c) => c.text)
            .join('')
            .trim();
          if (txt) return { ok: true, polished: txt, providerUsed: 'gemini' };
        }
      } catch {
        // fall through to local polish
      }
    }

    const suffix = contextType.includes('买家秀')
      ? '，自然手机实拍视角，柔和室内窗光，真实居家生活背景，面料与做工细节清晰自然，高信任度真实买家反馈质感'
      : '，商业级棚拍柔和漫射光，高级极简留白构图，主体居中质感细腻，微距级材质纹理与真实自然阴影，2K 高清电商高点击率主图风格';
    return {
      ok: true,
      polished: `${baseText || '高级极简电商商品主角视觉'}${suffix}`,
      providerUsed: 'demo',
    };
  },
};
