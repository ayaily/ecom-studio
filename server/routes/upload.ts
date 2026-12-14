import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import { Router, Request, Response } from 'express';
import { UPLOADS_DIR } from '../db.js';
import { resolveLocalFilePath } from '../services/demoRenderer.js';

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    cb(null, `up_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024, files: 20 },
});

export const uploadRouter = Router();

uploadRouter.post('/upload', upload.array('files', 20), async (req: Request, res: Response) => {
  const files = (req.files as Express.Multer.File[]) || [];
  if (files.length === 0) {
    res.status(400).json({ error: '请至少选择一张图片上传' });
    return;
  }

  const results = [];
  for (const f of files) {
    let width = 0;
    let height = 0;
    try {
      const meta = await sharp(f.path).metadata();
      width = meta.width || 0;
      height = meta.height || 0;
    } catch {
      // keep 0 if non-standard image
    }
    results.push({
      url: `/uploads/${f.filename}`,
      filename: f.filename,
      originalName: Buffer.from(f.originalname, 'latin1').toString('utf8'),
      size: f.size,
      width,
      height,
    });
  }

  res.json({ ok: true, files: results });
});

uploadRouter.post('/upload/from-showcase', async (req: Request, res: Response) => {
  const { showcaseUrl, label } = req.body as { showcaseUrl?: string; label?: string };
  if (!showcaseUrl) {
    res.status(400).json({ error: '缺少素材地址' });
    return;
  }

  const localPath = resolveLocalFilePath(showcaseUrl);
  if (!localPath) {
    res.status(404).json({ error: '未找到本地案例图片' });
    return;
  }

  const outName = `ref_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.png`;
  const outPath = path.join(UPLOADS_DIR, outName);
  const info = await sharp(localPath).png().toFile(outPath);

  res.json({
    ok: true,
    file: {
      url: `/uploads/${outName}`,
      filename: outName,
      originalName: label ? `${label}.png` : outName,
      size: info.size,
      width: info.width,
      height: info.height,
    },
  });
});

uploadRouter.post('/links/extract', async (req: Request, res: Response) => {
  const { rawText } = req.body as { rawText?: string };
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 20);

  if (lines.length === 0) {
    res.status(400).json({ error: '请粘贴至少一条商品链接、商品 ID 或图片直链' });
    return;
  }

  const showcasePool = [
    '/showcase/case-minimal-silver.svg',
    '/showcase/case-camel-luxe.svg',
    '/showcase/case-floral-vintage.svg',
    '/showcase/case-pure-white.svg',
    '/showcase/case-riviera-holiday.svg',
    '/showcase/case-yoga-latte.svg',
  ];

  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isDirectImage = /^https?:\/\/.+\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(line);
    const idMatch = line.match(/[?&]id=(\d{6,})/) || line.match(/\b(\d{8,15})\b/);
    const itemId = idMatch ? idMatch[1] : `ITEM${100800 + i}`;

    let extractedImages: string[] = [];
    let sourceMode: 'direct' | 'mock_fallback' = 'mock_fallback';
    let title = `采集商品 #${itemId}`;

    if (isDirectImage) {
      try {
        const resp = await fetch(line, { signal: AbortSignal.timeout(8000) });
        if (resp.ok) {
          const buf = Buffer.from(await resp.arrayBuffer());
          const outName = `ext_${Date.now()}_${i}.png`;
          const outPath = path.join(UPLOADS_DIR, outName);
          await sharp(buf).png().toFile(outPath);
          extractedImages = [`/uploads/${outName}`];
          sourceMode = 'direct';
          title = `图片直链素材 #${i + 1}`;
        }
      } catch {
        // fallback to mock preview below
      }
    }

    if (extractedImages.length === 0) {
      extractedImages = [
        showcasePool[i % showcasePool.length],
        showcasePool[(i + 1) % showcasePool.length],
        showcasePool[(i + 2) % showcasePool.length],
      ];
      title = line.includes('taobao') || line.includes('tmall')
        ? `电商链接商品 #${itemId}（Mock 演示素材）`
        : `商品素材包 #${itemId}（Mock 演示素材）`;
    }

    items.push({
      id: itemId,
      rawInput: line,
      title,
      sourceMode,
      images: extractedImages,
    });
  }

  res.json({
    ok: true,
    items,
    note: '直链图片已自动下载；电商平台商品链接在本地体验版中采用通用解析 + Mock 兜底素材，方便直接跑通裂变重绘流程。',
  });
});
