import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { db, getAISettings } from '../db.js';
import { requireAuth } from './auth.js';
import { enqueueTask } from '../services/taskRunner.js';

export const tasksRouter = Router();

const COST_MAP: Record<string, (params: Record<string, unknown>, inputCount: number) => number> = {
  free_generate: (p) => Math.max(1, Number(p.count) || 1) * 2,
  ctr_replica: (p) => {
    const virals = Array.isArray(p.viralRefs) ? Math.max(1, p.viralRefs.length) : 1;
    return virals * Math.max(1, Number(p.countPerViral) || 1) * 2;
  },
  aspect_resize: (_p, inputCount) => Math.max(1, inputCount),
  sku_search: (p, inputCount) => {
    const skus = Array.isArray(p.skus) ? p.skus.length : inputCount;
    return Math.max(1, skus) * 2;
  },
  buyer_show: (p) => {
    const count = Number(p.count) || 9;
    return Math.max(4, Math.round((count / 9) * 12));
  },
  buyer_show_replica: (p) => {
    const refs = Array.isArray(p.refImgs) ? Math.max(1, p.refImgs.length) : 1;
    return refs * 2;
  },
  batch_tryon: (p) => {
    const prods = Array.isArray(p.productImgs) ? Math.max(1, p.productImgs.length) : 1;
    const mods = Array.isArray(p.modelImgs) ? Math.max(1, p.modelImgs.length) : 1;
    const per = Math.max(1, Number(p.perModelCount) || 1);
    return prods * mods * per * 2;
  },
  link_fission: (p, inputCount) => {
    const sel = Array.isArray(p.selectedImages) ? p.selectedImages.length : inputCount;
    return Math.max(1, sel) * 2;
  },
  search_material: (p) => (p.mode === 'replica' ? 12 : Math.max(1, Number(p.linkCount) || 1) * 18),
  video_gen: (p) => Math.max(1, Number(p.count) || 1) * 28,
};

const TITLE_PREFIX: Record<string, string> = {
  free_generate: '自由生图',
  ctr_replica: '高点击率复刻',
  aspect_resize: '主图改比例',
  sku_search: 'SKU搜索图',
  buyer_show: '买家秀生成',
  buyer_show_replica: '买家秀 1:1 复刻',
  batch_tryon: '批量换装',
  link_fission: '链接裂变',
  search_material: '搜推素材',
  video_gen: '视频生成',
};

tasksRouter.get('/', (req: Request, res: Response) => {
  if (!req.user) {
    res.json({ tasks: [] });
    return;
  }

  const { statusGroup, type, q } = req.query as {
    statusGroup?: 'running' | 'pending' | 'finished' | 'all';
    type?: string;
    q?: string;
  };

  const conditions: string[] = ['user_id = ?'];
  const values: (string | number)[] = [req.user.id];

  if (statusGroup === 'running') {
    conditions.push(`status = 'running'`);
  } else if (statusGroup === 'pending') {
    conditions.push(`status = 'pending'`);
  } else if (statusGroup === 'finished') {
    conditions.push(`status IN ('completed', 'failed')`);
  }

  if (type && type !== 'all') {
    conditions.push('type = ?');
    values.push(type);
  }

  if (q && q.trim()) {
    conditions.push('(title LIKE ? OR prompt LIKE ? OR id LIKE ?)');
    const like = `%${q.trim()}%`;
    values.push(like, like, like);
  }

  const sql = `SELECT * FROM tasks WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT 80`;
  const rows = db.prepare(sql).all(...values) as Array<Record<string, unknown>>;

  const getAssets = db.prepare('SELECT * FROM assets WHERE task_id = ? ORDER BY created_at ASC');
  const tasks = rows.map((row) => ({
    ...row,
    params: JSON.parse(String(row.params_json || '{}')),
    inputFiles: JSON.parse(String(row.input_files_json || '[]')),
    assets: getAssets.all(String(row.id)),
  }));

  res.json({ tasks });
});

tasksRouter.get('/:id', requireAuth, (req: Request, res: Response) => {
  const taskId = String(req.params.id);
  const task = db
    .prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
    .get(taskId, req.user!.id) as Record<string, unknown> | undefined;

  if (!task) {
    res.status(404).json({ error: '任务不存在' });
    return;
  }

  const assets = db
    .prepare('SELECT * FROM assets WHERE task_id = ? ORDER BY created_at ASC')
    .all(String(task.id));

  res.json({
    task: {
      ...task,
      params: JSON.parse(String(task.params_json || '{}')),
      inputFiles: JSON.parse(String(task.input_files_json || '[]')),
      assets,
    },
  });
});

tasksRouter.post('/', requireAuth, (req: Request, res: Response) => {
  const { type, title, prompt, model, params, inputFiles } = req.body as {
    type?: string;
    title?: string;
    prompt?: string;
    model?: string;
    params?: Record<string, unknown>;
    inputFiles?: string[];
  };

  if (!type || !COST_MAP[type]) {
    res.status(400).json({ error: '不支持的任务类型' });
    return;
  }

  const safeParams = params || {};
  const safeInputs = Array.isArray(inputFiles) ? inputFiles : [];
  const costPoints = COST_MAP[type](safeParams, safeInputs.length);

  const user = db.prepare('SELECT points FROM users WHERE id = ?').get(req.user!.id) as { points: number };
  if (user.points < costPoints) {
    res.status(402).json({
      error: `积分不足（本次需要 ${costPoints} 点，当前剩余 ${user.points} 点），可在右上角签到或模拟充值积分。`,
    });
    return;
  }

  const settings = getAISettings();
  const effectiveProvider =
    model === 'demo-studio-v1'
      ? 'demo'
      : settings.provider === 'gemini' && settings.geminiApiKey
        ? 'gemini'
        : settings.provider === 'openai' && settings.openaiApiKey
          ? 'openai'
          : 'demo';

  const taskId = `tsk_${crypto.randomUUID().slice(0, 10)}`;
  const prefix = TITLE_PREFIX[type] || '创作任务';
  const finalTitle =
    title && title.trim()
      ? title.trim().slice(0, 60)
      : `${prefix} · ${(prompt || '').trim().slice(0, 22) || new Date().toLocaleTimeString('zh-CN', { hour12: false })}`;

  db.prepare('UPDATE users SET points = points - ? WHERE id = ?').run(costPoints, req.user!.id);
  db.prepare(
    `INSERT INTO points_log (id, user_id, delta, reason, task_id) VALUES (?, ?, ?, ?, ?)`
  ).run(`pl_${crypto.randomUUID().slice(0, 10)}`, req.user!.id, -costPoints, `提交任务：${finalTitle}`, taskId);

  db.prepare(
    `INSERT INTO tasks (id, user_id, type, title, status, progress, provider, model, prompt, params_json, input_files_json, cost_points)
     VALUES (?, ?, ?, ?, 'pending', 0, ?, ?, ?, ?, ?, ?)`
  ).run(
    taskId,
    req.user!.id,
    type,
    finalTitle,
    effectiveProvider,
    model || (effectiveProvider === 'gemini' ? settings.geminiImageModel : effectiveProvider === 'openai' ? settings.openaiImageModel : 'demo-studio-v1'),
    prompt || '',
    JSON.stringify(safeParams),
    JSON.stringify(safeInputs),
    costPoints
  );

  enqueueTask(taskId);

  const created = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId) as Record<string, unknown>;
  const updatedUser = db.prepare('SELECT points FROM users WHERE id = ?').get(req.user!.id) as { points: number };

  res.status(201).json({
    ok: true,
    task: {
      ...created,
      params: safeParams,
      inputFiles: safeInputs,
      assets: [],
    },
    remainingPoints: updatedUser.points,
  });
});

tasksRouter.post('/:id/retry', requireAuth, (req: Request, res: Response) => {
  const taskId = String(req.params.id);
  const task = db
    .prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
    .get(taskId, req.user!.id) as Record<string, unknown> | undefined;

  if (!task) {
    res.status(404).json({ error: '任务不存在' });
    return;
  }

  db.prepare(
    `UPDATE tasks SET status = 'pending', progress = 0, error_message = NULL, updated_at = datetime('now') WHERE id = ?`
  ).run(taskId);

  enqueueTask(taskId);
  res.json({ ok: true });
});

tasksRouter.delete('/:id', requireAuth, (req: Request, res: Response) => {
  const result = db
    .prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?')
    .run(String(req.params.id), req.user!.id);

  if (result.changes === 0) {
    res.status(404).json({ error: '任务不存在' });
    return;
  }
  res.json({ ok: true });
});
