import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { OUTPUTS_DIR, UPLOADS_DIR } from '../db.js';

export function resolveLocalFilePath(fileUrlOrPath: string): string | null {
  if (!fileUrlOrPath) return null;
  if (fs.existsSync(fileUrlOrPath)) return fileUrlOrPath;
  if (fileUrlOrPath.startsWith('/uploads/')) {
    const p = path.join(UPLOADS_DIR, path.basename(fileUrlOrPath));
    return fs.existsSync(p) ? p : null;
  }
  if (fileUrlOrPath.startsWith('/outputs/')) {
    const p = path.join(OUTPUTS_DIR, path.basename(fileUrlOrPath));
    return fs.existsSync(p) ? p : null;
  }
  if (fileUrlOrPath.startsWith('/showcase/')) {
    const p = path.resolve(process.cwd(), 'public/showcase', path.basename(fileUrlOrPath));
    return fs.existsSync(p) ? p : null;
  }
  return null;
}

export function getDimensionsForRatio(aspectRatio: string, quality: string = '1K'): { width: number; height: number } {
  const scale = quality === '2K' ? 1.25 : 1;
  const baseMap: Record<string, [number, number]> = {
    '1:1': [1024, 1024],
    '3:4': [960, 1280],
    '4:3': [1280, 960],
    '2:3': [896, 1344],
    '3:2': [1344, 896],
    '9:16': [768, 1365],
    '16:9': [1365, 768],
    '21:9': [1440, 617],
  };
  const [w, h] = baseMap[aspectRatio] || baseMap['3:4'];
  return {
    width: Math.round(w * scale),
    height: Math.round(h * scale),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const PALETTES = [
  { bg1: '#1a1b22', bg2: '#2d2430', accent: '#e5484d', glow: '#f59e0b', text: '#f4f4f5' },
  { bg1: '#231f1e', bg2: '#3a3029', accent: '#d97757', glow: '#f3d5b5', text: '#faf7f2' },
  { bg1: '#171c24', bg2: '#253142', accent: '#60a5fa', glow: '#c4b5fd', text: '#f1f5f9' },
  { bg1: '#1d221e', bg2: '#2f3d33', accent: '#34d399', glow: '#a7f3d0', text: '#f0fdf4' },
  { bg1: '#241b24', bg2: '#3d2838', accent: '#f472b6', glow: '#fbcfe8', text: '#fdf2f8' },
  { bg1: '#26221c', bg2: '#42392c', accent: '#eab308', glow: '#fef08a', text: '#fefce8' },
  { bg1: '#192026', bg2: '#2b3945', accent: '#38bdf8', glow: '#bae6fd', text: '#f0f9ff' },
  { bg1: '#221c1d', bg2: '#3b262a', accent: '#fb7185', glow: '#fecdd3', text: '#fff1f2' },
  { bg1: '#1f1e26', bg2: '#333042', accent: '#a78bfa', glow: '#ddd6fe', text: '#f5f3ff' },
];

export const BUYER_SHOW_SCENES = [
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

export async function renderAspectResizeImage(options: {
  sourcePath: string;
  targetRatio: '3:4' | '1:1';
  layoutMode: 'fidelity' | 'smart';
  outFileName: string;
}): Promise<{ filePath: string; url: string; width: number; height: number }> {
  const width = 1440;
  const height = options.targetRatio === '3:4' ? 1920 : 1440;
  const outPath = path.join(OUTPUTS_DIR, options.outFileName);

  const srcBuf = fs.readFileSync(options.sourcePath);

  // Ambient blurred background matching the source palette
  const bgBuf = await sharp(srcBuf)
    .resize(width, height, { fit: 'cover', position: 'center' })
    .blur(options.layoutMode === 'smart' ? 42 : 28)
    .modulate({ brightness: options.layoutMode === 'smart' ? 0.94 : 0.88, saturation: 1.05 })
    .toBuffer();

  const innerPad = options.layoutMode === 'smart' ? Math.round(width * 0.08) : 0;
  const fgWidth = width - innerPad * 2;
  const fgHeight = height - innerPad * 2;

  const fgBuf = await sharp(srcBuf)
    .resize(fgWidth, fgHeight, { fit: 'inside', withoutEnlargement: false })
    .png()
    .toBuffer();

  await sharp(bgBuf)
    .composite([{ input: fgBuf, gravity: 'center' }])
    .png({ quality: 92 })
    .toFile(outPath);

  return {
    filePath: outPath,
    url: `/outputs/${options.outFileName}`,
    width,
    height,
  };
}

export async function renderDemoStudioImage(options: {
  moduleLabel: string;
  prompt: string;
  aspectRatio: string;
  quality?: string;
  variantIndex: number;
  sourceImages?: string[];
  badgeText?: string;
  caption?: string;
  outFileName: string;
}): Promise<{ filePath: string; url: string; width: number; height: number; caption: string }> {
  const { width, height } = getDimensionsForRatio(options.aspectRatio, options.quality || '1K');
  const outPath = path.join(OUTPUTS_DIR, options.outFileName);
  const palette = PALETTES[options.variantIndex % PALETTES.length];

  const resolvedSources = (options.sourceImages || [])
    .map(resolveLocalFilePath)
    .filter((p): p is string => Boolean(p));

  const shortPrompt = (options.prompt || '商业棚拍光影电商主图').trim().slice(0, 46);
  const badge = options.badgeText || `${options.moduleLabel} · 方案 ${options.variantIndex + 1}`;
  const cx1 = Math.round(width * (0.2 + ((options.variantIndex * 19) % 50) / 100));
  const cy1 = Math.round(height * (0.18 + ((options.variantIndex * 13) % 30) / 100));
  const cx2 = Math.round(width * (0.78 - ((options.variantIndex * 11) % 35) / 100));
  const cy2 = Math.round(height * (0.76 - ((options.variantIndex * 7) % 25) / 100));

  // Base editorial studio canvas SVG
  const baseSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${palette.bg1}" />
          <stop offset="100%" stop-color="${palette.bg2}" />
        </linearGradient>
        <radialGradient id="g1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.32" />
          <stop offset="100%" stop-color="${palette.accent}" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="g2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${palette.glow}" stop-opacity="0.22" />
          <stop offset="100%" stop-color="${palette.glow}" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bg)" />
      <circle cx="${cx1}" cy="${cy1}" r="${Math.round(width * 0.48)}" fill="url(#g1)" />
      <circle cx="${cx2}" cy="${cy2}" r="${Math.round(width * 0.44)}" fill="url(#g2)" />
      <rect x="${Math.round(width * 0.05)}" y="${Math.round(height * 0.04)}" width="${Math.round(width * 0.9)}" height="${Math.round(height * 0.92)}" rx="28" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2" />
      ${
        resolvedSources.length === 0
          ? `
        <g opacity="0.9">
          <rect x="${Math.round(width * 0.16)}" y="${Math.round(height * 0.22)}" width="${Math.round(width * 0.68)}" height="${Math.round(height * 0.46)}" rx="32" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" stroke-width="2"/>
          <circle cx="${Math.round(width * 0.5)}" cy="${Math.round(height * 0.41)}" r="${Math.round(Math.min(width, height) * 0.13)}" fill="${palette.accent}" fill-opacity="0.24" stroke="${palette.glow}" stroke-opacity="0.55" stroke-width="2"/>
          <path d="M ${Math.round(width * 0.44)} ${Math.round(height * 0.45)} L ${Math.round(width * 0.5)} ${Math.round(height * 0.35)} L ${Math.round(width * 0.56)} ${Math.round(height * 0.45)} Z" fill="${palette.text}" fill-opacity="0.78"/>
          <text x="${Math.round(width * 0.5)}" y="${Math.round(height * 0.58)}" text-anchor="middle" fill="${palette.text}" font-family="PingFang SC, Helvetica Neue, Arial, sans-serif" font-size="${Math.round(width * 0.036)}" font-weight="600">${escapeXml(badge)}</text>
        </g>`
          : ''
      }
      <rect x="${Math.round(width * 0.08)}" y="${Math.round(height * 0.80)}" width="${Math.round(width * 0.84)}" height="${Math.round(height * 0.12)}" rx="18" fill="rgba(12,12,16,0.68)" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
      <text x="${Math.round(width * 0.115)}" y="${Math.round(height * 0.852)}" fill="${palette.glow}" font-family="PingFang SC, Helvetica Neue, Arial, sans-serif" font-size="${Math.round(width * 0.024)}" font-weight="600">${escapeXml(badge)} · DEMO STUDIO · ${escapeXml(options.aspectRatio)}</text>
      <text x="${Math.round(width * 0.115)}" y="${Math.round(height * 0.892)}" fill="rgba(255,255,255,0.88)" font-family="PingFang SC, Helvetica Neue, Arial, sans-serif" font-size="${Math.round(width * 0.024)}">${escapeXml(shortPrompt)}${options.prompt.length > 46 ? '…' : ''}</text>
    </svg>
  `;

  let pipeline = sharp(Buffer.from(baseSvg));
  const composites: sharp.OverlayOptions[] = [];

  if (resolvedSources.length === 1) {
    const cardW = Math.round(width * 0.72);
    const cardH = Math.round(height * 0.62);
    const hueShift = (options.variantIndex * 8) % 24;
    const imgBuf = await sharp(resolvedSources[0])
      .resize(cardW, cardH, { fit: 'cover', position: 'center' })
      .modulate({
        brightness: 0.96 + (options.variantIndex % 3) * 0.04,
        saturation: 0.95 + (options.variantIndex % 4) * 0.05,
        hue: hueShift,
      })
      .png()
      .toBuffer();

    const maskSvg = `<svg width="${cardW}" height="${cardH}"><rect x="0" y="0" width="${cardW}" height="${cardH}" rx="28" ry="28"/></svg>`;
    const roundedBuf = await sharp(imgBuf)
      .composite([{ input: Buffer.from(maskSvg), blend: 'dest-in' }])
      .png()
      .toBuffer();

    composites.push({
      input: roundedBuf,
      left: Math.round((width - cardW) / 2),
      top: Math.round(height * 0.11),
    });
  } else if (resolvedSources.length >= 2) {
    // Side-by-side or main + inset studio composition (great for 批量换装 & 高点击率复刻!)
    const mainW = Math.round(width * 0.68);
    const mainH = Math.round(height * 0.62);
    const mainBuf = await sharp(resolvedSources[resolvedSources.length - 1])
      .resize(mainW, mainH, { fit: 'cover', position: 'center' })
      .modulate({
        brightness: 0.98 + (options.variantIndex % 3) * 0.03,
        saturation: 1.04,
      })
      .png()
      .toBuffer();

    const mainMask = `<svg width="${mainW}" height="${mainH}"><rect x="0" y="0" width="${mainW}" height="${mainH}" rx="28" ry="28"/></svg>`;
    const mainRounded = await sharp(mainBuf)
      .composite([{ input: Buffer.from(mainMask), blend: 'dest-in' }])
      .png()
      .toBuffer();

    const insetW = Math.round(width * 0.28);
    const insetH = Math.round(insetW * 1.2);
    const insetBuf = await sharp(resolvedSources[0])
      .resize(insetW, insetH, { fit: 'cover', position: 'center' })
      .png()
      .toBuffer();

    const insetMask = `<svg width="${insetW}" height="${insetH}"><rect x="0" y="0" width="${insetW}" height="${insetH}" rx="20" ry="20"/></svg>`;
    const insetRounded = await sharp(insetBuf)
      .composite([{ input: Buffer.from(insetMask), blend: 'dest-in' }])
      .png()
      .toBuffer();

    composites.push(
      {
        input: mainRounded,
        left: Math.round(width * 0.12),
        top: Math.round(height * 0.11),
      },
      {
        input: insetRounded,
        left: Math.round(width * 0.64),
        top: Math.round(height * 0.47),
      }
    );
  }

  if (composites.length > 0) {
    pipeline = pipeline.composite(composites);
  }

  await pipeline.png({ quality: 92 }).toFile(outPath);

  return {
    filePath: outPath,
    url: `/outputs/${options.outFileName}`,
    width,
    height,
    caption: options.caption || badge,
  };
}
