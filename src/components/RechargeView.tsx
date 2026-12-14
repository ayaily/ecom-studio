import React, { useEffect, useState } from 'react';
import { Sparkles, Check, RefreshCw, Loader2 } from 'lucide-react';
import { api } from '../api';
import { RECHARGE_PACKAGES } from '../data/showcases';
import type { OrderRecord, PointsLogItem, UserInfo } from '../types';

interface RechargeViewProps {
  user: UserInfo | null;
  initialTab?: 'packages' | 'records' | 'logs';
  onRequireLogin: () => void;
  onPointsUpdated: () => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

const LOG_CATEGORIES = [
  { id: 'all', label: '全部' },
  { id: 'income', label: '收入' },
  { id: 'expense', label: '支出' },
  { id: 'recharge', label: '充值' },
  { id: 'generate', label: '生成' },
  { id: 'consume', label: '消费' },
  { id: 'checkin', label: '签到' },
  { id: 'invite', label: '邀请' },
] as const;

export const RechargeView: React.FC<RechargeViewProps> = ({
  user,
  initialTab = 'packages',
  onRequireLogin,
  onPointsUpdated,
  onToast,
}) => {
  const [tab, setTab] = useState<'packages' | 'records' | 'logs'>(initialTab);
  const [selectedPkgId, setSelectedPkgId] = useState<string>(RECHARGE_PACKAGES[0].id);
  const [recharging, setRecharging] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [logs, setLogs] = useState<PointsLogItem[]>([]);
  const [logCategory, setLogCategory] = useState('all');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadRecords = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.listOrders({ orderType: 'recharge' });
      setOrders(res.orders);
    } finally {
      setLoading(false);
    }
  };

  const loadLogs = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.getPointsLogs(logCategory);
      setLogs(res.logs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'records') void loadRecords();
    if (tab === 'logs') void loadLogs();
  }, [tab, logCategory, user]);

  const selectedPkg = RECHARGE_PACKAGES.find((p) => p.id === selectedPkgId) || RECHARGE_PACKAGES[0];

  const handleConfirmRecharge = async () => {
    if (!user) {
      onRequireLogin();
      return;
    }
    setRecharging(true);
    try {
      const res = await api.rechargePackage(selectedPkg.id);
      onToast(res.message, 'success');
      onPointsUpdated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '模拟充值失败', 'error');
    } finally {
      setRecharging(false);
    }
  };

  return (
    <div className="w-full max-w-[960px] mx-auto px-4 pt-6 pb-28 md:pb-16 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">优惠充值</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            所有积分套餐永久有效 · 当前为本地演示模拟充值（不涉及真实扣款）
          </p>
        </div>
        {user && (
          <div className="px-4 py-2 rounded-2xl studio-card text-xs flex items-center gap-1.5">
            <Sparkles size={14} className="text-[var(--accent)]" />
            <span className="text-[var(--text-secondary)]">当前余额</span>
            <span className="text-base font-bold text-[var(--text-primary)]">{user.points} 点</span>
          </div>
        )}
      </div>

      {/* Top Tabs */}
      <div className="flex items-center gap-6 border-b border-[var(--border-subtle)]">
        {(
          [
            { id: 'packages', label: '充值积分' },
            { id: 'records', label: '充值记录' },
            { id: 'logs', label: '积分记录' },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-3 text-sm font-medium relative cursor-pointer ${
                active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {t.label}
              {active && <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[var(--accent)]" />}
            </button>
          );
        })}
      </div>

      {tab === 'packages' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {RECHARGE_PACKAGES.map((pkg) => {
              const active = pkg.id === selectedPkgId;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedPkgId(pkg.id)}
                  className={`text-left p-4 rounded-2xl border transition-all relative cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                      : 'studio-card hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] px-2 py-0.5 rounded-full studio-surface-2 text-[var(--text-secondary)]">
                      {pkg.tag}
                    </span>
                    {active && (
                      <span className="w-5 h-5 rounded-full bg-[var(--accent)] text-white flex items-center justify-center">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                  <div className="text-2xl font-bold text-[var(--text-primary)]">
                    ¥{pkg.priceCny.toFixed(2)}
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-[var(--accent)]">
                    {pkg.totalPoints.toLocaleString()} 分
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                    本金 {pkg.basePoints.toLocaleString()} + 赠送 {pkg.bonusPoints.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] mt-2 pt-2 border-t border-[var(--border-subtle)]">
                    永久有效 · 不限次数
                  </div>
                </button>
              );
            })}
          </div>

          <div className="studio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--text-secondary)]">
              已选：<strong className="text-[var(--text-primary)]">{selectedPkg.totalPoints.toLocaleString()} 积分</strong>
              （含赠送 {selectedPkg.bonusPoints.toLocaleString()} 分）
            </div>
            <button
              type="button"
              disabled={recharging}
              onClick={() => void handleConfirmRecharge()}
              className="h-10 px-6 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {recharging && <Loader2 size={14} className="animate-spin" />}
              模拟确认充值 · ¥{selectedPkg.priceCny.toFixed(2)}
            </button>
          </div>
        </div>
      )}

      {tab === 'records' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void loadRecords()}
              className="h-8 px-3 rounded-xl studio-card text-xs text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw size={12} /> 刷新
            </button>
          </div>
          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="animate-spin text-[var(--text-muted)]" />
            </div>
          ) : orders.length === 0 ? (
            <div className="studio-card rounded-2xl py-16 text-center text-xs text-[var(--text-muted)]">
              暂无充值记录
            </div>
          ) : (
            <div className="studio-card rounded-2xl p-4 space-y-2.5">
              {orders.map((o) => (
                <div key={o.id} className="p-3 rounded-xl studio-surface-2 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">{o.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{o.created_at} · {o.id}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[var(--text-primary)]">¥{o.amount_cny.toFixed(2)}</div>
                    <div className="text-[11px] text-emerald-400">已入账</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'logs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {LOG_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setLogCategory(c.id)}
                  className={`h-8 px-3 rounded-xl text-xs font-medium cursor-pointer ${
                    logCategory === c.id
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]'
                      : 'studio-card text-[var(--text-secondary)]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadLogs()}
              className="h-8 px-3 rounded-xl studio-card text-xs text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw size={12} /> 刷新
            </button>
          </div>

          <div className="studio-card rounded-2xl p-4 overflow-x-auto">
            {logs.length === 0 ? (
              <div className="py-12 text-center text-xs text-[var(--text-muted)]">暂无该分类积分记录</div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="py-2 pr-3">时间</th>
                    <th className="py-2 px-3">分类</th>
                    <th className="py-2 px-3">变动</th>
                    <th className="py-2 pl-3">说明</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 pr-3 text-[var(--text-muted)] whitespace-nowrap">{l.created_at}</td>
                      <td className="py-2.5 px-3 text-[var(--text-secondary)]">{l.category || '-'}</td>
                      <td className={`py-2.5 px-3 font-semibold ${l.delta >= 0 ? 'text-emerald-400' : 'text-[var(--text-primary)]'}`}>
                        {l.delta >= 0 ? `+${l.delta}` : l.delta}
                      </td>
                      <td className="py-2.5 pl-3 text-[var(--text-secondary)]">{l.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
