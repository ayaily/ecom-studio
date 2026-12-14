import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Wallet,
  ReceiptText,
  Store,
  Loader2,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '../api';
import { MODULE_LABELS } from '../data/showcases';
import type { OrderRecord, PointsLogItem, ProfileAnalytics, ShopBinding, UserInfo } from '../types';

interface ProfileViewProps {
  user: UserInfo | null;
  onRequireLogin: () => void;
  onGoRecharge: (tab?: 'packages' | 'records' | 'logs') => void;
  onGoShops: () => void;
}

type ProfileTab = 'overview' | 'stats' | 'balance' | 'orders' | 'shops';

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  onRequireLogin,
  onGoRecharge,
  onGoShops,
}) => {
  const [tab, setTab] = useState<ProfileTab>('overview');
  const [range, setRange] = useState<'7d' | '30d' | 'month'>('7d');
  const [analytics, setAnalytics] = useState<ProfileAnalytics | null>(null);
  const [logs, setLogs] = useState<PointsLogItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [orderType, setOrderType] = useState<'all' | 'shop_subscription' | 'recharge'>('all');
  const [orderStatus, setOrderStatus] = useState<'all' | 'paid' | 'refunded' | 'closed'>('all');
  const [shops, setShops] = useState<ShopBinding[]>([]);
  const [loading, setLoading] = useState(false);

  const loadAll = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [aRes, lRes, oRes, sRes] = await Promise.all([
        api.getProfileAnalytics(range),
        api.getPointsLogs('all'),
        api.listOrders({ orderType, status: orderStatus }),
        api.listShops(),
      ]);
      setAnalytics(aRes.analytics);
      setLogs(lRes.logs);
      setOrders(oRes.orders);
      setShops(sRes.shops);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [user, range, orderType, orderStatus]);

  if (!user) {
    return (
      <div className="w-full max-w-[920px] mx-auto px-4 pt-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-[var(--text-primary)]">个人中心</h2>
        <p className="text-sm text-[var(--text-muted)]">登录后查看任务统计、交付趋势、余额流水与授权店铺</p>
        <button
          type="button"
          onClick={onRequireLogin}
          className="h-9 px-5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
        >
          立即登录
        </button>
      </div>
    );
  }

  const navItems: Array<{ id: ProfileTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: '概览', icon: <LayoutDashboard size={15} /> },
    { id: 'stats', label: '使用统计', icon: <BarChart3 size={15} /> },
    { id: 'balance', label: '余额', icon: <Wallet size={15} /> },
    { id: 'orders', label: '购买记录', icon: <ReceiptText size={15} /> },
    { id: 'shops', label: '授权店铺', icon: <Store size={15} /> },
  ];

  const maxDailyDelivery = Math.max(
    1,
    ...(analytics?.stats.daily.map((d) => d.images + d.videos) || [1])
  );

  return (
    <div className="w-full max-w-[1060px] mx-auto px-4 pt-6 pb-28 md:pb-16">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">个人中心</h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          {user.nickname}（{user.account}）· {user.level}
        </p>
      </div>

      <div className="grid md:grid-cols-[200px_1fr] gap-5 items-start">
        {/* Sidebar */}
        <aside className="studio-card rounded-2xl p-2 flex md:flex-col gap-1 overflow-x-auto">
          {navItems.map((it) => {
            const active = tab === it.id;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => setTab(it.id)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)]'
                }`}
              >
                {it.icon}
                {it.label}
              </button>
            );
          })}
        </aside>

        {/* Main Content */}
        <div className="space-y-5 min-w-0">
          {loading && !analytics ? (
            <div className="py-20 flex justify-center">
              <Loader2 className="animate-spin text-[var(--text-muted)]" />
            </div>
          ) : (
            <>
              {/* TAB 1: 概览 */}
              {tab === 'overview' && analytics && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: '近 7 天任务', val: `${analytics.overview.tasks7d} 次` },
                      { label: '近 7 天预扣', val: `${analytics.overview.preDeduct7d} 积分` },
                      { label: '当前积分', val: `${analytics.overview.currentPoints} 分`, accent: true },
                      { label: '授权店铺', val: `${analytics.overview.boundShops} 家` },
                    ].map((kpi) => (
                      <div key={kpi.label} className="studio-card rounded-2xl p-4">
                        <div className="text-xs text-[var(--text-muted)]">{kpi.label}</div>
                        <div
                          className={`text-xl font-bold mt-1.5 ${
                            kpi.accent ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {kpi.val}
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-[11px] text-[var(--text-muted)]">
                    任务次数与预扣积分按任务创建日统计；图片、视频数量按完成时间统计；预扣积分为退款前合计，未扣除退款。
                  </p>

                  {/* 7-day Delivery Chart */}
                  <div className="studio-card rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-[var(--text-primary)]">近 7 天交付趋势</h2>
                      <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--accent)]" /> 图片（张）
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-xs bg-sky-400" /> 视频（条）
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-2 h-36 items-end pt-4">
                      {analytics.stats.daily.slice(-7).map((d) => {
                        const imgH = Math.round((d.images / maxDailyDelivery) * 96);
                        const vidH = Math.round((d.videos / maxDailyDelivery) * 96);
                        return (
                          <div key={d.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                            <div className="text-[10px] text-[var(--text-muted)]">{d.images + d.videos}</div>
                            <div className="w-full max-w-[32px] flex flex-col justify-end gap-0.5 rounded-t-lg overflow-hidden bg-[var(--bg-surface-2)] min-h-[6px]">
                              {vidH > 0 && <div className="w-full bg-sky-400" style={{ height: `${Math.max(4, vidH)}px` }} />}
                              {imgH > 0 && <div className="w-full bg-[var(--accent)]" style={{ height: `${Math.max(4, imgH)}px` }} />}
                            </div>
                            <span className="text-[10px] text-[var(--text-muted)]">{d.date.slice(5)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Daily Summary Table */}
                  <div className="studio-card rounded-2xl p-5 space-y-3 overflow-x-auto">
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">最近使用（按天汇总）</h2>
                    <table className="w-full text-xs text-left">
                      <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                        <tr>
                          <th className="py-2 pr-3">日期</th>
                          <th className="py-2 px-3">任务数</th>
                          <th className="py-2 px-3">交付图片</th>
                          <th className="py-2 px-3">交付视频</th>
                          <th className="py-2 pl-3 text-right">预扣积分</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                        {analytics.stats.daily.slice().reverse().map((d) => (
                          <tr key={d.date}>
                            <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">{d.date}</td>
                            <td className="py-2.5 px-3">{d.tasks}</td>
                            <td className="py-2.5 px-3">{d.images} 张</td>
                            <td className="py-2.5 px-3">{d.videos} 条</td>
                            <td className="py-2.5 pl-3 text-right">{d.preDeduct}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: 使用统计 */}
              {tab === 'stats' && analytics && (
                <div className="space-y-5">
                  <div className="flex items-center gap-2">
                    {(
                      [
                        { id: '7d', label: '近 7 天' },
                        { id: '30d', label: '近 30 天' },
                        { id: 'month', label: '本月' },
                      ] as const
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRange(r.id)}
                        className={`h-8 px-3.5 rounded-xl text-xs font-medium cursor-pointer ${
                          range === r.id
                            ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]'
                            : 'studio-card text-[var(--text-secondary)]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: '任务总次数', val: `${analytics.stats.totalTasks}` },
                      { label: '交付图片', val: `${analytics.stats.deliveredImages} 张` },
                      { label: '交付视频', val: `${analytics.stats.deliveredVideos} 条` },
                      { label: '任务成功率', val: `${analytics.stats.successRate.toFixed(1)}%` },
                    ].map((k) => (
                      <div key={k.label} className="studio-card rounded-2xl p-4">
                        <div className="text-xs text-[var(--text-muted)]">{k.label}</div>
                        <div className="text-xl font-bold text-[var(--text-primary)] mt-1.5">{k.val}</div>
                      </div>
                    ))}
                  </div>

                  {/* Category Distribution */}
                  <div className="studio-card rounded-2xl p-5 space-y-3">
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">任务类别分布（按任务次数）</h2>
                    {analytics.stats.byType.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] py-4">当前周期暂无任务数据</p>
                    ) : (
                      <div className="space-y-2.5">
                        {analytics.stats.byType.map((item) => {
                          const pct = Math.round((item.count / Math.max(1, analytics.stats.totalTasks)) * 100);
                          return (
                            <div key={item.type} className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="text-[var(--text-primary)]">
                                  {MODULE_LABELS[item.type] || item.type}
                                </span>
                                <span className="text-[var(--text-muted)]">
                                  {item.count} 次（{pct}%）
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                                <div className="h-full bg-[var(--accent)] rounded-full" style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: 余额 */}
              {tab === 'balance' && analytics && (
                <div className="space-y-5">
                  <div className="studio-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-[var(--text-muted)]">当前可用积分</div>
                      <div className="text-3xl font-bold text-[var(--accent)] mt-1">{user.points}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onGoRecharge('packages')}
                        className="h-9 px-4 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                      >
                        充值积分
                      </button>
                      <button
                        type="button"
                        onClick={() => onGoRecharge('records')}
                        className="h-9 px-4 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                      >
                        充值记录
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="studio-card rounded-2xl p-4">
                      <div className="text-xs text-[var(--text-muted)]">累计充值</div>
                      <div className="text-lg font-bold text-[var(--text-primary)] mt-1">
                        {analytics.balanceSummary.totalRecharged}
                      </div>
                    </div>
                    <div className="studio-card rounded-2xl p-4">
                      <div className="text-xs text-[var(--text-muted)]">累计消耗</div>
                      <div className="text-lg font-bold text-[var(--text-primary)] mt-1">
                        {analytics.balanceSummary.totalSpent}
                      </div>
                    </div>
                    <div className="studio-card rounded-2xl p-4">
                      <div className="text-xs text-[var(--text-muted)]">近期入账</div>
                      <div className="text-lg font-bold text-emerald-400 mt-1">
                        +{analytics.balanceSummary.recentIncome}
                      </div>
                    </div>
                  </div>

                  <div className="studio-card rounded-2xl p-5 space-y-3 overflow-x-auto">
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">积分流水</h2>
                    <table className="w-full text-xs text-left">
                      <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                        <tr>
                          <th className="py-2 pr-3">时间</th>
                          <th className="py-2 px-3">类型</th>
                          <th className="py-2 px-3">变动</th>
                          <th className="py-2 px-3">余额</th>
                          <th className="py-2 pl-3">说明</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {logs.map((l) => (
                          <tr key={l.id}>
                            <td className="py-2.5 pr-3 text-[var(--text-muted)] whitespace-nowrap">{l.created_at}</td>
                            <td className="py-2.5 px-3 text-[var(--text-secondary)]">{l.category || '变动'}</td>
                            <td
                              className={`py-2.5 px-3 font-semibold ${
                                l.delta >= 0 ? 'text-emerald-400' : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {l.delta >= 0 ? `+${l.delta}` : l.delta}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--text-secondary)]">{l.balance_after ?? '-'}</td>
                            <td className="py-2.5 pl-3 text-[var(--text-secondary)]">{l.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: 购买记录 */}
              {tab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: '全部' },
                          { id: 'shop_subscription', label: '店铺订阅' },
                          { id: 'recharge', label: '积分充值' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setOrderType(t.id)}
                          className={`h-8 px-3 rounded-xl text-xs font-medium cursor-pointer ${
                            orderType === t.id
                              ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]'
                              : 'studio-card text-[var(--text-secondary)]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <select
                      value={orderStatus}
                      onChange={(e) => setOrderStatus(e.target.value as 'all' | 'paid' | 'refunded' | 'closed')}
                      className="h-8 px-3 rounded-xl studio-card text-xs text-[var(--text-primary)] outline-none"
                    >
                      <option value="all">全部状态</option>
                      <option value="paid">已支付</option>
                      <option value="refunded">已退款</option>
                      <option value="closed">已关闭</option>
                    </select>
                  </div>

                  {orders.length === 0 ? (
                    <div className="studio-card rounded-2xl py-16 text-center space-y-3">
                      <p className="text-xs text-[var(--text-muted)]">暂无购买记录</p>
                      <button
                        type="button"
                        onClick={() => onGoRecharge('packages')}
                        className="h-8 px-4 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                      >
                        去充值
                      </button>
                    </div>
                  ) : (
                    <div className="studio-card rounded-2xl p-4 space-y-2.5">
                      {orders.map((o) => (
                        <div
                          key={o.id}
                          className="p-3 rounded-xl studio-surface-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[var(--text-primary)]">{o.title}</div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                              订单号：{o.id} · {o.created_at}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-[var(--text-primary)]">¥{o.amount_cny.toFixed(2)}</div>
                            <div className="text-[11px] text-emerald-400">已支付</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: 授权店铺 */}
              {tab === 'shops' && (
                <div className="studio-card rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--text-primary)]">
                        已授权 {shops.length} 家店铺
                      </h2>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        授权后可直接读取店铺商品并支持千牛多账号共享
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onGoShops}
                      className="h-9 px-4 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      前往店铺绑定 <ArrowUpRight size={13} />
                    </button>
                  </div>

                  {shops.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                      暂未绑定店铺，点击右上角「前往店铺绑定」添加
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {shops.map((s) => (
                        <div key={s.id} className="p-3 rounded-xl studio-surface-2 flex items-center justify-between text-xs">
                          <div>
                            <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] mr-2">
                              {s.platform}
                            </span>
                            <span className="font-semibold text-[var(--text-primary)]">{s.shop_name}</span>
                            <span className="text-[var(--text-muted)] ml-2">ID: {s.shop_id}</span>
                          </div>
                          <span className="text-emerald-400">有效期至 {s.expires_at}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
