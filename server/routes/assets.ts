import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { db } from '../db.js';
import { requireAuth } from './auth.js';

export const assetsRouter = Router();

assetsRouter.get('/assets', requireAuth, (req: Request, res: Response) => {
  const { moduleType, favoriteOnly, q } = req.query as {
    moduleType?: string;
    favoriteOnly?: string;
    q?: string;
  };

  const conditions: string[] = ['user_id = ?'];
  const values: (string | number)[] = [req.user!.id];

  if (moduleType && moduleType !== 'all') {
    conditions.push('module_type = ?');
    values.push(moduleType);
  }
  if (favoriteOnly === '1' || favoriteOnly === 'true') {
    conditions.push('is_favorite = 1');
  }
  if (q && q.trim()) {
    conditions.push('(prompt LIKE ? OR caption LIKE ?)');
    const like = `%${q.trim()}%`;
    values.push(like, like);
  }

  const sql = `SELECT * FROM assets WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT 120`;
  const assets = db.prepare(sql).all(...values);
  res.json({ assets });
});

assetsRouter.patch('/assets/:id/favorite', requireAuth, (req: Request, res: Response) => {
  const id = String(req.params.id);
  const row = db
    .prepare('SELECT id, is_favorite FROM assets WHERE id = ? AND user_id = ?')
    .get(id, req.user!.id) as { id: string; is_favorite: number } | undefined;

  if (!row) {
    res.status(404).json({ error: '素材不存在' });
    return;
  }

  const nextVal = row.is_favorite ? 0 : 1;
  db.prepare('UPDATE assets SET is_favorite = ? WHERE id = ?').run(nextVal, row.id);
  res.json({ ok: true, is_favorite: nextVal });
});

assetsRouter.delete('/assets/:id', requireAuth, (req: Request, res: Response) => {
  const resDel = db
    .prepare('DELETE FROM assets WHERE id = ? AND user_id = ?')
    .run(String(req.params.id), req.user!.id);

  if (resDel.changes === 0) {
    res.status(404).json({ error: '素材不存在' });
    return;
  }
  res.json({ ok: true });
});

// Model groups (preset + user custom)
assetsRouter.get('/model-groups', (req: Request, res: Response) => {
  const rows = req.user
    ? (db
        .prepare(
          'SELECT * FROM model_groups WHERE is_preset = 1 OR user_id = ? ORDER BY is_preset DESC, created_at DESC'
        )
        .all(req.user.id) as Array<Record<string, unknown>>)
    : (db
        .prepare('SELECT * FROM model_groups WHERE is_preset = 1 ORDER BY created_at DESC')
        .all() as Array<Record<string, unknown>>);

  const groups = rows.map((r) => ({
    ...r,
    images: JSON.parse(String(r.images_json || '[]')),
  }));
  res.json({ groups });
});

assetsRouter.post('/model-groups', requireAuth, (req: Request, res: Response) => {
  const { name, description, images } = req.body as {
    name?: string;
    description?: string;
    images?: string[];
  };

  if (!name || !name.trim()) {
    res.status(400).json({ error: '请填写模特组名称' });
    return;
  }
  if (!Array.isArray(images) || images.length === 0) {
    res.status(400).json({ error: '请至少包含 1 张模特图' });
    return;
  }

  const id = `mg_${crypto.randomUUID().slice(0, 10)}`;
  db.prepare(
    `INSERT INTO model_groups (id, user_id, name, description, images_json, is_preset) VALUES (?, ?, ?, ?, ?, 0)`
  ).run(id, req.user!.id, name.trim(), (description || '').trim(), JSON.stringify(images.slice(0, 5)));

  res.status(201).json({
    ok: true,
    group: {
      id,
      user_id: req.user!.id,
      name: name.trim(),
      description: (description || '').trim(),
      images: images.slice(0, 5),
      is_preset: 0,
    },
  });
});

assetsRouter.delete('/model-groups/:id', requireAuth, (req: Request, res: Response) => {
  const result = db
    .prepare('DELETE FROM model_groups WHERE id = ? AND user_id = ? AND is_preset = 0')
    .run(String(req.params.id), req.user!.id);

  if (result.changes === 0) {
    res.status(404).json({ error: '无法删除（预设组或不存在）' });
    return;
  }
  res.json({ ok: true });
});
