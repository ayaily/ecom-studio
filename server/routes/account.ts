import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { db } from '../db.js';
import { requireAuth } from './auth.js';

export const accountRouter = Router();

const DISCOUNT_TIERS = [
  { threshold: 500, rate: 98, label: '9.8折' },
  { threshold: 2000, rate: 95, label: '9.5折' },
  { threshold: 6000, rate: 90, label: '9.0折' },
  { threshold: 15000, rate: 85, label: '8.5折' },
];

const RECHARGE_MAP: Record<string, { priceCny: number; basePoints: number; bonusPoints: number }> = {
  'pkg-99': { priceCny: 99, basePoints: 990, bonusPoints: 120 },
  'pkg-399': { priceCny: 399, basePoints: 3990, bonusPoints: 560 },
  'pkg-1299': { priceCny: 1299, basePoints: 12990, bonusPoints: 2080 },
  'pkg-3980': { priceCny: 3980, basePoints: 39800, bonusPoints: 6800 },
  'pkg-9980': { priceCny: 9980, basePoints: 99800, bonusPoints: 18000 },
  'pkg-16800': { priceCny: 16800, basePoints: 168000, bonusPoints: 34000 },
};

function currentMonthWindow() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01 00:00`;
  return { cycleStart: fmt(start), cycleEnd: fmt(end), monthPrefix: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}` };
}

// ── Monthly Discount Tier ──
accountRouter.get('/points/discount', requireAuth, (req: Request, res: Response) => {
  const { cycleStart, cycleEnd, monthPrefix } = currentMonthWindow();
  const rows = db
    .prepare(`SELECT delta, category FROM points_log WHERE user_id = ? AND created_at LIKE ?`)
    .all(req.user!.id, `${monthPrefix}%`) as Array<{ delta: number; category: string }>;

  let netSpent = 0;
  for (const r of rows) {
    if (r.delta < 0) netSpent += Math.abs(r.delta);
    else if (r.category === 'refund') netSpent -= r.delta;
  }
  netSpent = Math.max(0, netSpent);

  let currentRate = 100;
  let currentLabel = '无折扣';
  for (const tier of DISCOUNT_TIERS) {
    if (netSpent >= tier.threshold) {
      currentRate = tier.rate;
      currentLabel = tier.label;
    }
  }
  const nextTier = DISCOUNT_TIERS.find((t) => netSpent < t.threshold) || null;

  res.json({
    discount: {
      cycleStart,
      cycleEnd,
      netSpent,
      currentRate,
      currentLabel,
      nextTierSpent: nextTier ? nextTier.threshold : null,
      nextTierLabel: nextTier ? nextTier.label : null,
      remainingToNext: nextTier ? Math.max(0, nextTier.threshold - netSpent) : 0,
      tiers: DISCOUNT_TIERS,
    },
  });
});

// ── Points Logs with Category Filter ──
accountRouter.get('/points/logs', requireAuth, (req: Request, res: Response) => {
  const category = String(req.query.category || 'all');
  let sql = 'SELECT * FROM points_log WHERE user_id = ?';
  const args: (string | number)[] = [req.user!.id];

  if (category === 'income') sql += ' AND delta > 0';
  else if (category === 'expense') sql += ' AND delta < 0';
  else if (['recharge', 'generate', 'consume', 'checkin', 'invite'].includes(category)) {
    sql += ' AND category = ?';
    args.push(category);
  }
  sql += ' ORDER BY created_at DESC LIMIT 100';
  const logs = db.prepare(sql).all(...args);
  res.json({ logs });
});

// ── Profile Overview & Analytics ──
accountRouter.get('/profile/analytics', requireAuth, (req: Request, res: Response) => {
  const range = (['7d', '30d', 'month'].includes(String(req.query.range)) ? String(req.query.range) : '7d') as
    | '7d'
    | '30d'
    | 'month';

  const user = db.prepare('SELECT points FROM users WHERE id = ?').get(req.user!.id) as { points: number };
  const tasks = db
    .prepare('SELECT id, type, status, cost_points, created_at FROM tasks WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.id) as Array<{ id: string; type: string; status: string; cost_points: number; created_at: string }>;
  const assets = db
    .prepare('SELECT id, kind, task_id, created_at FROM assets WHERE user_id = ?')
    .all(req.user!.id) as Array<{ id: string; kind: string; task_id: string; created_at: string }>;
  const shopsCount = (db.prepare('SELECT COUNT(*) as c FROM shops WHERE user_id = ?').get(req.user!.id) as { c: number }).c;
  const logs = db
    .prepare('SELECT delta, category FROM points_log WHERE user_id = ?')
    .all(req.user!.id) as Array<{ delta: number; category: string }>;

  const now = new Date();
  const daysBack = range === '30d' ? 30 : range === 'month' ? now.getDate() : 7;
  const cutoff = new Date(now.getTime() - daysBack * 86400 * 1000).toISOString().slice(0, 10);
  const cutoff7 = new Date(now.getTime() - 7 * 86400 * 1000).toISOString().slice(0, 10);

  const tasks7d = tasks.filter((t) => t.created_at.slice(0, 10) >= cutoff7);
  const preDeduct7d = tasks7d.reduce((acc, t) => acc + (t.cost_points || 0), 0);

  const inRangeTasks = tasks.filter((t) => t.created_at.slice(0, 10) >= cutoff);
  const inRangeAssets = assets.filter((a) => a.created_at.slice(0, 10) >= cutoff);

  const deliveredImages = inRangeAssets.filter((a) => a.kind !== 'video').length;
  const deliveredVideos = inRangeAssets.filter((a) => a.kind === 'video').length;
  const finished = inRangeTasks.filter((t) => t.status === 'completed' || t.status === 'failed');
  const completedCount = finished.filter((t) => t.status === 'completed').length;
  const successRate = finished.length > 0 ? Math.round((completedCount / finished.length) * 1000) / 10 : 0;

  // Build daily series for the last min(daysBack, 8) days
  const dailyCount = Math.min(daysBack, 8);
  const daily = [];
  for (let i = dailyCount - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400 * 1000).toISOString().slice(0, 10);
    const dayTasks = tasks.filter((t) => t.created_at.slice(0, 10) === d);
    const dayAssets = assets.filter((a) => a.created_at.slice(0, 10) === d);
    daily.push({
      date: d,
      tasks: dayTasks.length,
      images: dayAssets.filter((a) => a.kind !== 'video').length,
      videos: dayAssets.filter((a) => a.kind === 'video').length,
      preDeduct: dayTasks.reduce((s, t) => s + (t.cost_points || 0), 0),
      completed: dayTasks.filter((t) => t.status === 'completed').length,
      failed: dayTasks.filter((t) => t.status === 'failed').length,
    });
  }

  const typeCounts: Record<string, number> = {};
  for (const t of inRangeTasks) {
    typeCounts[t.type] = (typeCounts[t.type] || 0) + 1;
  }

  let totalRecharged = 0;
  let totalSpent = 0;
  let recentIncome = 0;
  for (const l of logs) {
    if (l.category === 'recharge' && l.delta > 0) totalRecharged += l.delta;
    if (l.delta < 0) totalSpent += Math.abs(l.delta);
    if (l.delta > 0) recentIncome += l.delta;
  }

  res.json({
    analytics: {
      overview: {
        tasks7d: tasks7d.length,
        preDeduct7d,
        currentPoints: user.points,
        boundShops: shopsCount,
      },
      stats: {
        range,
        totalTasks: inRangeTasks.length,
        deliveredImages,
        deliveredVideos,
        successRate,
        daily,
        byType: Object.entries(typeCounts).map(([type, count]) => ({ type, count })),
      },
      balanceSummary: {
        totalRecharged,
        totalSpent,
        recentIncome,
      },
    },
  });
});

// ── Orders & Simulated Recharge ──
accountRouter.get('/orders', requireAuth, (req: Request, res: Response) => {
  const orderType = String(req.query.orderType || 'all');
  const status = String(req.query.status || 'all');
  const conds = ['user_id = ?'];
  const vals: (string | number)[] = [req.user!.id];
  if (orderType !== 'all') {
    conds.push('order_type = ?');
    vals.push(orderType);
  }
  if (status !== 'all') {
    conds.push('status = ?');
    vals.push(status);
  }
  const orders = db.prepare(`SELECT * FROM orders WHERE ${conds.join(' AND ')} ORDER BY created_at DESC LIMIT 80`).all(...vals);
  res.json({ orders });
});

accountRouter.post('/orders/recharge', requireAuth, (req: Request, res: Response) => {
  const { packageId } = req.body as { packageId?: string };
  const pkg = packageId ? RECHARGE_MAP[packageId] : null;
  if (!pkg) {
    res.status(400).json({ error: '无效的充值套餐' });
    return;
  }
  const totalPoints = pkg.basePoints + pkg.bonusPoints;
  const orderId = `ord_${crypto.randomUUID().slice(0, 10)}`;
  db.prepare(
    `INSERT INTO orders (id, user_id, order_type, title, amount_cny, points_base, points_bonus, status) VALUES (?, ?, 'recharge', ?, ?, ?, ?, 'paid')`
  ).run(orderId, req.user!.id, `积分充值包 ¥${pkg.priceCny.toFixed(2)}（${totalPoints} 分）`, pkg.priceCny, pkg.basePoints, pkg.bonusPoints);

  db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(totalPoints, req.user!.id);
  const updated = db.prepare('SELECT points FROM users WHERE id = ?').get(req.user!.id) as { points: number };
  db.prepare(
    `INSERT INTO points_log (id, user_id, delta, category, balance_after, reason) VALUES (?, ?, ?, 'recharge', ?, ?)`
  ).run(
    `pl_${crypto.randomUUID().slice(0, 10)}`,
    req.user!.id,
    totalPoints,
    updated.points,
    `模拟充值 ¥${pkg.priceCny.toFixed(2)}（本金 ${pkg.basePoints} + 赠送 ${pkg.bonusPoints}）`
  );

  res.json({ ok: true, orderId, points: updated.points, added: totalPoints, message: `模拟充值成功，已入账 +${totalPoints} 积分` });
});

// ── Referrals ──
accountRouter.get('/referrals', requireAuth, (req: Request, res: Response) => {
  let user = db.prepare('SELECT id, referral_code FROM users WHERE id = ?').get(req.user!.id) as {
    id: string;
    referral_code: string | null;
  };
  let code = user.referral_code;
  if (!code) {
    code = `LT${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    db.prepare('UPDATE users SET referral_code = ? WHERE id = ?').run(code, req.user!.id);
  }
  const records = db
    .prepare('SELECT * FROM referrals WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(req.user!.id) as Array<{ reward_points: number }>;

  res.json({
    referral: {
      referralCode: code,
      referralUrl: `https://ayaily.github.io/ecom-studio/?ref=${code}`,
      invitedCount: records.length,
      totalEarnedPoints: records.reduce((s, r) => s + (r.reward_points || 0), 0),
      records,
    },
  });
});

accountRouter.post('/referrals/simulate', requireAuth, (req: Request, res: Response) => {
  const id = `ref_${crypto.randomUUID().slice(0, 10)}`;
  const randSuffix = String(Math.floor(1000 + Math.random() * 9000));
  const reward = 495;
  db.prepare(
    `INSERT INTO referrals (id, user_id, invitee_account, first_recharge_points, reward_points, status) VALUES (?, ?, ?, 990, ?, '已发放')`
  ).run(id, req.user!.id, `138****${randSuffix}`, reward);
  db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(reward, req.user!.id);
  const updated = db.prepare('SELECT points FROM users WHERE id = ?').get(req.user!.id) as { points: number };
  db.prepare(
    `INSERT INTO points_log (id, user_id, delta, category, balance_after, reason) VALUES (?, ?, ?, 'invite', ?, ?)`
  ).run(`pl_${crypto.randomUUID().slice(0, 10)}`, req.user!.id, reward, updated.points, `邀请好友 138****${randSuffix} 首充返佣`);
  res.json({ ok: true, reward, points: updated.points, message: `模拟好友首充成功，获得 +${reward} 积分返佣` });
});

// ── User Preferences (Auto Download) ──
accountRouter.patch('/auth/preferences', requireAuth, (req: Request, res: Response) => {
  const { auto_download } = req.body as { auto_download?: boolean };
  if (typeof auto_download === 'boolean') {
    db.prepare('UPDATE users SET auto_download = ? WHERE id = ?').run(auto_download ? 1 : 0, req.user!.id);
  }
  res.json({ ok: true, auto_download: Boolean(auto_download) });
});

// ── Shop Bindings (Qianniu Multi-Account Sharing) ──
accountRouter.get('/shops', requireAuth, (req: Request, res: Response) => {
  const rows = db
    .prepare('SELECT * FROM shops WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.id) as Array<Record<string, unknown>>;
  const shops = rows.map((r) => ({
    ...r,
    shared_accounts: JSON.parse(String(r.shared_accounts_json || '[]')),
  }));
  res.json({ shops });
});

accountRouter.post('/shops', requireAuth, (req: Request, res: Response) => {
  const { shop_name, platform, shop_id, role } = req.body as {
    shop_name?: string;
    platform?: string;
    shop_id?: string;
    role?: 'owner' | 'shared';
  };
  if (!shop_name?.trim()) {
    res.status(400).json({ error: '请输入店铺名称' });
    return;
  }
  const id = `shp_${crypto.randomUUID().slice(0, 10)}`;
  const safeId = shop_id?.trim() || `TB${Math.floor(10000000 + Math.random() * 90000000)}`;
  db.prepare(
    `INSERT INTO shops (id, user_id, shop_name, platform, shop_id, role, owner_account, shared_accounts_json) VALUES (?, ?, ?, ?, ?, ?, ?, '[]')`
  ).run(id, req.user!.id, shop_name.trim(), platform || '淘宝', safeId, role || 'owner', req.user!.account);

  res.status(201).json({ ok: true, id });
});

accountRouter.patch('/shops/:id/shared', requireAuth, (req: Request, res: Response) => {
  const shopId = String(req.params.id);
  const { shared_accounts } = req.body as { shared_accounts?: string[] };
  db.prepare('UPDATE shops SET shared_accounts_json = ? WHERE id = ? AND user_id = ?').run(
    JSON.stringify((shared_accounts || []).slice(0, 20)),
    shopId,
    req.user!.id
  );
  res.json({ ok: true });
});

accountRouter.delete('/shops/:id', requireAuth, (req: Request, res: Response) => {
  db.prepare('DELETE FROM shops WHERE id = ? AND user_id = ?').run(String(req.params.id), req.user!.id);
  res.json({ ok: true });
});

// ── Buyer Show Templates CRUD ──
accountRouter.get('/buyer-templates', (req: Request, res: Response) => {
  const rows = req.user
    ? (db
        .prepare('SELECT * FROM buyer_templates WHERE is_preset = 1 OR user_id = ? ORDER BY is_preset DESC, created_at DESC')
        .all(req.user.id) as Array<Record<string, unknown>>)
    : (db.prepare('SELECT * FROM buyer_templates WHERE is_preset = 1 ORDER BY created_at DESC').all() as Array<
        Record<string, unknown>
      >);

  res.json({
    templates: rows.map((r) => ({ ...r, images: JSON.parse(String(r.images_json || '[]')) })),
  });
});

accountRouter.post('/buyer-templates', requireAuth, (req: Request, res: Response) => {
  const { name, description, images } = req.body as { name?: string; description?: string; images?: string[] };
  if (!name?.trim()) {
    res.status(400).json({ error: '请输入模板名称' });
    return;
  }
  if (!Array.isArray(images) || images.length === 0) {
    res.status(400).json({ error: '请至少包含 1 张参考图' });
    return;
  }
  const id = `bt_${crypto.randomUUID().slice(0, 10)}`;
  db.prepare(
    `INSERT INTO buyer_templates (id, user_id, name, description, images_json, is_preset) VALUES (?, ?, ?, ?, ?, 0)`
  ).run(id, req.user!.id, name.trim(), (description || '').trim(), JSON.stringify(images.slice(0, 5)));
  res.status(201).json({
    ok: true,
    template: { id, user_id: req.user!.id, name: name.trim(), description: (description || '').trim(), images: images.slice(0, 5), is_preset: 0 },
  });
});

accountRouter.delete('/buyer-templates/:id', requireAuth, (req: Request, res: Response) => {
  db.prepare('DELETE FROM buyer_templates WHERE id = ? AND user_id = ? AND is_preset = 0').run(
    String(req.params.id),
    req.user!.id
  );
  res.json({ ok: true });
});

// ── SKU Reader (for SKU搜索图) ──
accountRouter.post('/sku/read', (req: Request, res: Response) => {
  const { rawText } = req.body as { rawText?: string };
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 10);
  if (lines.length === 0) {
    res.status(400).json({ error: '请粘贴至少一个商品链接或商品 ID' });
    return;
  }
  const pool = [
    { color: '奶杏燕麦', img: '/showcase/case-cream-nude.svg' },
    { color: '冷银高级灰', img: '/showcase/case-minimal-silver.svg' },
    { color: '静奢暖驼', img: '/showcase/case-camel-luxe.svg' },
    { color: '极简纯白', img: '/showcase/case-pure-white.svg' },
    { color: '复古碎花', img: '/showcase/case-floral-vintage.svg' },
    { color: '街头曜石黑', img: '/showcase/case-street-black.svg' },
  ];
  const products = lines.map((line, i) => {
    const idMatch = line.match(/[?&]id=(\d{6,})/) || line.match(/\b(\d{8,15})\b/);
    const productId = idMatch ? idMatch[1] : `SPU${880100 + i}`;
    const skus = [0, 1, 2].map((k) => {
      const pick = pool[(i * 2 + k) % pool.length];
      return {
        skuId: `${productId}_${k + 1}`,
        label: `${pick.color} · 均码/S-L`,
        image: pick.img,
      };
    });
    return { productId, rawInput: line, title: `商品 #${productId}`, skus };
  });
  res.json({ ok: true, products });
});

// ── Batch Asset Operations (Publish / Delete) ──
accountRouter.post('/assets/batch-publish', requireAuth, (req: Request, res: Response) => {
  const { ids, status } = req.body as { ids?: string[]; status?: 'published' | 'partial' | 'unpublished' };
  const target = status || 'published';
  const stmt = db.prepare('UPDATE assets SET publish_status = ? WHERE id = ? AND user_id = ?');
  for (const id of ids || []) {
    stmt.run(target, id, req.user!.id);
  }
  res.json({ ok: true, updated: (ids || []).length });
});

accountRouter.post('/assets/batch-delete', requireAuth, (req: Request, res: Response) => {
  const { ids } = req.body as { ids?: string[] };
  const stmt = db.prepare('DELETE FROM assets WHERE id = ? AND user_id = ?');
  for (const id of ids || []) {
    stmt.run(id, req.user!.id);
  }
  res.json({ ok: true, deleted: (ids || []).length });
});
