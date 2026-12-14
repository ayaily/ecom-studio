import crypto from 'node:crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { db } from '../db.js';

export interface AuthUser {
  id: string;
  account: string;
  account_type: string;
  nickname: string;
  points: number;
  level: string;
  last_checkin_date: string | null;
  created_at: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      authToken?: string;
    }
  }
}

export function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  const qToken = req.query.token;
  if (typeof qToken === 'string' && qToken) return qToken;
  return null;
}

export function attachOptionalUser(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return next();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`
    )
    .get(token) as AuthUser | undefined;
  if (row) {
    req.user = row;
    req.authToken = token;
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: '请先登录账号后再继续操作' });
    return;
  }
  next();
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export const authRouter = Router();

authRouter.post('/send-code', (req: Request, res: Response) => {
  const { account } = req.body as { account?: string };
  if (!account || !account.trim()) {
    res.status(400).json({ error: '请输入手机号或邮箱' });
    return;
  }
  // Local simulated OTP: any 4-6 digit code works; return devCode for convenience
  res.json({
    ok: true,
    message: '模拟验证码已发送（本地体验版输入 123456 即可登录）',
    devCode: '123456',
  });
});

authRouter.post('/login', (req: Request, res: Response) => {
  const { mode, account, code, inviteCode } = req.body as {
    mode?: 'phone' | 'email' | 'guest';
    account?: string;
    code?: string;
    inviteCode?: string;
  };

  let normalizedAccount = '';
  let accountType: 'phone' | 'email' | 'guest' = 'phone';
  let defaultNickname = '';

  if (mode === 'guest') {
    normalizedAccount = 'demo-merchant@studio.local';
    accountType = 'guest';
    defaultNickname = '体验商家';
  } else {
    const raw = (account || '').trim();
    if (!raw) {
      res.status(400).json({ error: mode === 'email' ? '请输入邮箱地址' : '请输入手机号' });
      return;
    }
    if (!code || code.trim().length < 4) {
      res.status(400).json({ error: '请输入验证码（本地体验可填 123456）' });
      return;
    }
    normalizedAccount = raw.toLowerCase();
    accountType = mode === 'email' ? 'email' : 'phone';
    defaultNickname =
      accountType === 'phone'
        ? `商家_${raw.slice(-4)}`
        : raw.split('@')[0].slice(0, 14) || '电商创作者';
  }

  let user = db.prepare('SELECT * FROM users WHERE account = ?').get(normalizedAccount) as AuthUser | undefined;
  let isNew = false;

  if (!user) {
    isNew = true;
    const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
    const bonus = inviteCode && inviteCode.trim() ? 240 : 200;
    db.prepare(
      `INSERT INTO users (id, account, account_type, nickname, points, level) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, normalizedAccount, accountType, defaultNickname, bonus, '标准会员');

    db.prepare(
      `INSERT INTO points_log (id, user_id, delta, reason) VALUES (?, ?, ?, ?)`
    ).run(
      `pl_${crypto.randomUUID().slice(0, 10)}`,
      id,
      bonus,
      inviteCode && inviteCode.trim() ? '新用户注册 + 邀请码奖励' : '新用户注册赠送体验积分'
    );

    user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as AuthUser;
  }

  const token = `tk_${crypto.randomBytes(24).toString('hex')}`;
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, user.id);

  res.json({
    ok: true,
    isNew,
    token,
    user: {
      ...user,
      checkedInToday: user.last_checkin_date === todayStr(),
    },
  });
});

authRouter.get('/me', requireAuth, (req: Request, res: Response) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as unknown as AuthUser;
  const logs = db
    .prepare('SELECT * FROM points_log WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(user.id);

  res.json({
    user: {
      ...user,
      checkedInToday: user.last_checkin_date === todayStr(),
    },
    pointsLog: logs,
  });
});

authRouter.post('/checkin', requireAuth, (req: Request, res: Response) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as unknown as AuthUser;
  const today = todayStr();
  if (user.last_checkin_date === today) {
    res.json({
      ok: true,
      alreadyCheckedIn: true,
      points: user.points,
      message: '今日已签到',
    });
    return;
  }

  const reward = 20;
  db.prepare('UPDATE users SET points = points + ?, last_checkin_date = ? WHERE id = ?').run(
    reward,
    today,
    user.id
  );
  db.prepare(`INSERT INTO points_log (id, user_id, delta, reason) VALUES (?, ?, ?, ?)`).run(
    `pl_${crypto.randomUUID().slice(0, 10)}`,
    user.id,
    reward,
    '每日签到奖励'
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as AuthUser;
  res.json({
    ok: true,
    alreadyCheckedIn: false,
    points: updated.points,
    reward,
    message: `签到成功，获得 +${reward} 积分`,
  });
});

authRouter.post('/topup-demo', requireAuth, (req: Request, res: Response) => {
  const reward = 100;
  db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(reward, req.user!.id);
  db.prepare(`INSERT INTO points_log (id, user_id, delta, reason) VALUES (?, ?, ?, ?)`).run(
    `pl_${crypto.randomUUID().slice(0, 10)}`,
    req.user!.id,
    reward,
    '本地开发模拟补充积分'
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as unknown as AuthUser;
  res.json({ ok: true, points: updated.points, message: `已模拟补充 +${reward} 积分` });
});

authRouter.post('/logout', requireAuth, (req: Request, res: Response) => {
  if (req.authToken) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(req.authToken);
  }
  res.json({ ok: true });
});
