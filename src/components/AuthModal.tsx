import React, { useState } from 'react';
import { X, Loader2, Sparkles, Zap } from 'lucide-react';
import { api, setStoredToken } from '../api';
import type { UserInfo } from '../types';
import { BrandIcon } from './BrandIcon';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onLoggedIn: (user: UserInfo, isNew?: boolean) => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, onLoggedIn, onToast }) => {
  const [tab, setTab] = useState<'phone' | 'email'>('phone');
  const [account, setAccount] = useState('');
  const [code, setCode] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [codeHint, setCodeHint] = useState('');

  if (!open) return null;

  const handleSendCode = async () => {
    if (!account.trim()) {
      onToast(tab === 'phone' ? '请先输入手机号' : '请先输入邮箱', 'error');
      return;
    }
    setSending(true);
    try {
      const res = await api.sendCode(account.trim());
      setCode(res.devCode);
      setCodeHint(res.message);
      onToast(`已发送模拟验证码：${res.devCode}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '发送失败', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.login({
        mode: tab,
        account: account.trim(),
        code: code.trim(),
        inviteCode: inviteCode.trim(),
      });
      setStoredToken(res.token);
      onLoggedIn(res.user, res.isNew);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '登录失败', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestLogin = async () => {
    setSubmitting(true);
    try {
      const res = await api.login({ mode: 'guest' });
      setStoredToken(res.token);
      onLoggedIn(res.user, res.isNew);
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '体验登录失败', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="studio-card w-full max-w-[410px] rounded-[26px] p-6 relative shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="absolute top-4 right-4 w-8 h-8 rounded-full studio-surface-2 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X size={16} />
        </button>

        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-5">
          <BrandIcon size={40} />
          <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">灵图素材</h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">电商商品图 · 买家秀 · 批量换装</p>
        </div>

        {/* Phone / Email Tabs */}
        <div className="grid grid-cols-2 p-1 rounded-xl studio-surface-2 mb-5">
          {(
            [
              { id: 'phone', label: '手机号' },
              { id: 'email', label: '邮箱' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setCodeHint('');
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                tab === t.id
                  ? 'bg-[var(--pill-active-bg)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <input
            type={tab === 'email' ? 'email' : 'tel'}
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            placeholder={tab === 'phone' ? '请输入手机号（如 13800138000）' : '请输入邮箱地址'}
            className="w-full h-11 px-3.5 rounded-xl studio-surface-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--border-strong)]"
          />

          <div className="flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="验证码（本地填 123456）"
              className="flex-1 h-11 px-3.5 rounded-xl studio-surface-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
            />
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSendCode()}
              className="h-11 px-3.5 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] shrink-0 cursor-pointer"
            >
              {sending ? '发送中...' : '发送验证码'}
            </button>
          </div>

          {tab === 'phone' && (
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="邀请码（选填，填写额外赠 40 点）"
              className="w-full h-10 px-3.5 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
            />
          )}

          {codeHint && <p className="text-[11px] text-emerald-400 px-1">{codeHint}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-sm font-semibold mt-1 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {submitting && <Loader2 size={15} className="animate-spin" />}
            登录 / 注册
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
          <div className="flex-1 h-px bg-[var(--border-subtle)]" />
          <span>或免输账号快速体验</span>
          <div className="flex-1 h-px bg-[var(--border-subtle)]" />
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleGuestLogin()}
          className="w-full h-10 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/40 text-[var(--accent)] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[var(--accent)] hover:text-white transition-colors cursor-pointer"
        >
          <Zap size={14} /> 一键体验商家登录（自动获赠 200 积分）
        </button>

        <p className="text-[11px] text-[var(--text-muted)] text-center mt-4 flex items-center justify-center gap-1">
          <Sparkles size={11} className="text-[var(--accent)]" />
          本地轻量认证 · 无需短信网关 · 新账号自动赠送 200 体验点
        </p>
      </div>
    </div>
  );
};
