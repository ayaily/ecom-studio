import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  ListTodo,
  History,
  SlidersHorizontal,
  Sun,
  Moon,
  Gift,
  LogOut,
  ChevronDown,
  Puzzle,
  User,
  Store,
  Share2,
  FolderDown,
  Headphones,
  Copy,
  ArrowLeft,
  Percent,
  X,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import type {
  AssetItem,
  CreateTab,
  DiscountInfo,
  MainNav,
  PublicAISettings,
  ReferralSummary,
  TaskItem,
  UploadedImage,
  UserInfo,
} from './types';
import { BrandIcon } from './components/BrandIcon';
import { CreateStudio } from './components/CreateStudio';
import { TaskCenter } from './components/TaskCenter';
import { HistoryGallery } from './components/HistoryGallery';
import { SettingsView } from './components/SettingsView';
import { ProfileView } from './components/ProfileView';
import { RechargeView } from './components/RechargeView';
import { ShopBindingView } from './components/ShopBindingView';
import { ExtensionModal } from './components/ExtensionModal';
import { AuthModal } from './components/AuthModal';
import { ImageLightbox } from './components/ImageLightbox';

interface ToastMsg {
  id: number;
  text: string;
  tone: 'default' | 'success' | 'error';
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('ecom_studio_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [nav, setNav] = useState<MainNav>('create');
  const [createTab, setCreateTab] = useState<CreateTab>('generate');
  const [rechargeInitialTab, setRechargeInitialTab] = useState<'packages' | 'records' | 'logs'>('packages');

  const [user, setUser] = useState<UserInfo | null>(null);
  const [discount, setDiscount] = useState<DiscountInfo | null>(null);
  const [referral, setReferral] = useState<ReferralSummary | null>(null);
  const [settings, setSettings] = useState<PublicAISettings | null>(null);

  // Modals & Popovers
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [userMenuMode, setUserMenuMode] = useState<'menu' | 'referral'>('menu');
  const [discountOpen, setDiscountOpen] = useState(false);
  const [autoDlModalOpen, setAutoDlModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [extensionModalOpen, setExtensionModalOpen] = useState(false);
  const [extBannerDismissed, setExtBannerDismissed] = useState(false);
  const [extVersion, setExtVersion] = useState<string | null>(null);

  const [previewAsset, setPreviewAsset] = useState<AssetItem | null>(null);
  const [pendingRef, setPendingRef] = useState<UploadedImage | null>(null);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const showToast = (text: string, tone: 'default' | 'success' | 'error' = 'default') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('ecom_studio_theme', theme);
  }, [theme]);

  // Listen for Chrome extension ready messages
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data.type === 'ECOM_STUDIO_EXT_READY') {
        setExtVersion(String(e.data.version || '1.2.2'));
      }
    };
    window.addEventListener('message', onMsg);
    window.postMessage({ type: 'ECOM_STUDIO_EXT_PING' }, '*');
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const refreshProfile = async () => {
    if (!getStoredToken()) return;
    try {
      const [meRes, discRes, refRes] = await Promise.all([
        api.me(),
        api.getDiscount().catch(() => null),
        api.getReferrals().catch(() => null),
      ]);
      setUser(meRes.user);
      if (discRes) setDiscount(discRes.discount);
      if (refRes) setReferral(refRes.referral);
    } catch {
      setStoredToken(null);
      setUser(null);
    }
  };

  useEffect(() => {
    void refreshProfile();
    api
      .getSettings()
      .then((r) => setSettings(r.settings))
      .catch(() => {});
  }, []);

  const handleCheckin = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await api.checkin();
      showToast(res.message, res.alreadyCheckedIn ? 'default' : 'success');
      await refreshProfile();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '签到失败', 'error');
    }
  };

  const handleToggleAutoDownload = async () => {
    if (!user) return;
    const nextVal = !user.auto_download;
    try {
      await api.updatePreferences({ auto_download: nextVal });
      setUser((prev) => (prev ? { ...prev, auto_download: nextVal } : prev));
      showToast(nextVal ? '已开启自动下载：生成成品将自动保存到本机 ✓' : '已关闭自动下载', nextVal ? 'success' : 'default');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '设置保存失败', 'error');
    }
  };

  const handleSimulateReferral = async () => {
    try {
      const res = await api.simulateReferral();
      showToast(res.message, 'success');
      await refreshProfile();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setDiscount(null);
    setReferral(null);
    setUserMenuOpen(false);
    showToast('已退出登录');
  };

  const handleSubmitTask = async (payload: {
    type: TaskItem['type'];
    title?: string;
    prompt?: string;
    model?: string;
    params?: Record<string, unknown>;
    inputFiles?: string[];
  }): Promise<boolean> => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('请先登录（支持一键体验商家登录）后提交创作任务');
      return false;
    }
    try {
      const res = await api.createTask(payload);
      setUser((prev) => (prev ? { ...prev, points: res.remainingPoints } : prev));
      void api.getDiscount().then((r) => setDiscount(r.discount)).catch(() => {});
      showToast('任务已提交，正在后台生成中 ✓', 'success');
      setNav('tasks');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : '提交任务失败', 'error');
      return false;
    }
  };

  const handleUseAssetAsRef = (asset: AssetItem) => {
    setPendingRef({
      url: asset.url,
      filename: `${asset.id}.png`,
      originalName: asset.caption || `${asset.id}.png`,
      width: asset.width,
      height: asset.height,
    });
    setNav('create');
    setCreateTab('generate');
    showToast('已设为自由生图参考图 ✓', 'success');
  };

  const dockItems: Array<{ id: 'create' | 'tasks' | 'history' | 'plugin' | 'settings'; label: string; icon: React.ReactNode }> = [
    { id: 'create', label: '创作', icon: <Sparkles size={18} /> },
    { id: 'tasks', label: '任务', icon: <ListTodo size={18} /> },
    { id: 'history', label: '历史', icon: <History size={18} /> },
    { id: 'plugin', label: '自动插件', icon: <Puzzle size={18} /> },
    { id: 'settings', label: 'AI设置', icon: <SlidersHorizontal size={18} /> },
  ];

  const activeEngineLabel =
    settings?.provider === 'gemini' && settings.hasGeminiKey
      ? 'Gemini API'
      : settings?.provider === 'openai' && settings.hasOpenaiKey
        ? 'OpenAI 兼容'
        : 'Demo 模式';

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Subtle Top Extension Status Bar (Logged-in, matching original site) */}
      {user && !extBannerDismissed && (
        <div
          className={`px-4 py-1.5 text-[11px] flex items-center justify-center gap-3 border-b ${
            extVersion
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-amber-500/8 border-amber-500/15 text-[var(--text-secondary)]'
          }`}
        >
          {extVersion ? (
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={12} className="text-emerald-400" />
              已连接「灵图素材」扩展 v{extVersion} · 一键采集与同步已就绪
            </span>
          ) : (
            <>
              <span>未连接「灵图素材」扩展 · 链接裂变与 SKU 读取当前以演示模式运行</span>
              <button
                type="button"
                onClick={() => setExtensionModalOpen(true)}
                className="text-[var(--accent)] font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                安装插件 <ExternalLink size={11} />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="关闭提示条"
            onClick={() => setExtBannerDismissed(true)}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Top Global Header matching logged-in gaoxing.meifannao.cn */}
      <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between bg-[var(--bg-page)]/88 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setNav('create')}
          className="inline-flex items-center gap-2.5 cursor-pointer"
          title="灵图素材 v2.0（点回创作）"
        >
          <BrandIcon size={28} />
          <span className="text-[15px] font-bold tracking-tight text-[var(--text-primary)]">灵图素材</span>
        </button>

        <div className="flex items-center gap-2">
          {/* Active AI Engine Status Pill */}
          <button
            type="button"
            onClick={() => setNav('settings')}
            className="hidden lg:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl studio-card text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            title="点击切换 Demo / Gemini / OpenAI API"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                activeEngineLabel === 'Demo 模式' ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            {activeEngineLabel}
          </button>

          {/* Logged-in: Check-in + Points/Recharge + Discount Dropdown */}
          {user && (
            <>
              <button
                type="button"
                onClick={() => void handleCheckin()}
                title="每日签到领积分"
                className="relative h-9 px-3 rounded-xl studio-card text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift size={14} className="text-[var(--accent)]" />
                <span className="hidden sm:inline">{user.checkedInToday ? '已签到' : '签到'}</span>
                {!user.checkedInToday && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--accent)]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setRechargeInitialTab('packages');
                  setNav('recharge');
                }}
                className="h-9 px-3 rounded-xl studio-card text-xs font-medium inline-flex items-center gap-1.5 hover:border-[var(--border-strong)] cursor-pointer"
              >
                <Sparkles size={13} className="text-[var(--accent)]" />
                <span className="font-bold text-[var(--text-primary)]">{user.points}</span>
                <span className="hidden sm:inline text-[var(--accent)] font-semibold pl-1 border-l border-[var(--border-subtle)]">
                  优惠充值
                </span>
              </button>

              {/* 生图折扣 Popover */}
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => {
                    setDiscountOpen((v) => !v);
                    setUserMenuOpen(false);
                  }}
                  className="h-9 px-3 rounded-xl studio-card text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Percent size={12} className="text-[var(--accent)]" />
                  <span>生图折扣</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {discount?.currentLabel || '无折扣'}
                  </span>
                  <ChevronDown size={12} />
                </button>

                {discountOpen && discount && (
                  <div className="studio-popover absolute right-0 top-11 z-40 w-80 rounded-2xl p-4 space-y-3">
                    <div>
                      <div className="text-sm font-bold text-[var(--text-primary)]">消耗积分 · 生图折扣</div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        净消耗 = 扣费 − 退款；当前生效「周期口径」
                      </p>
                    </div>
                    <div className="p-3 rounded-xl studio-surface-2 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">当前生图折扣</span>
                        <span className="font-bold text-[var(--accent)]">{discount.currentLabel}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">本月净消耗</span>
                        <span className="font-semibold text-[var(--text-primary)]">{discount.netSpent} 积分</span>
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        周期：{discount.cycleStart} ~ {discount.cycleEnd}
                      </div>
                      {discount.nextTierLabel && (
                        <div className="pt-1.5 space-y-1">
                          <div className="text-[11px] text-amber-300">
                            再消耗 {discount.remainingToNext} 积分即可享 {discount.nextTierLabel}
                          </div>
                          <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--accent)] rounded-full"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round((discount.netSpent / Math.max(1, discount.nextTierSpent || 500)) * 100)
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                      {discount.tiers.map((tier) => {
                        const reached = discount.netSpent >= tier.threshold;
                        return (
                          <div
                            key={tier.label}
                            className={`p-1.5 rounded-lg border ${
                              reached
                                ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                                : 'studio-surface-2 text-[var(--text-muted)]'
                            }`}
                          >
                            <div className="font-bold">{tier.label}</div>
                            <div>满{tier.threshold}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? '切换浅色' : '切换深色'}
            title={theme === 'dark' ? '切换浅色' : '切换深色'}
            className="w-9 h-9 rounded-xl studio-card flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {/* Login Button OR Red Circle Account Avatar Dropdown */}
          {!user ? (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="h-9 px-4 rounded-xl studio-card text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              登录注册
            </button>
          ) : (
            <div className="relative">
              <button
                type="button"
                aria-label="账号"
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setUserMenuMode('menu');
                  setDiscountOpen(false);
                }}
                className="w-9 h-9 rounded-full bg-[var(--accent)] text-white text-sm font-bold flex items-center justify-center shadow-sm hover:opacity-90 cursor-pointer"
              >
                {(user.nickname || user.account || 'U').slice(0, 1).toUpperCase()}
              </button>

              {userMenuOpen && (
                <div className="studio-popover absolute right-0 top-11 z-40 w-76 rounded-2xl p-3.5 space-y-3">
                  {userMenuMode === 'menu' ? (
                    <>
                      <div className="pb-2.5 border-b border-[var(--border-subtle)] space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-[var(--text-primary)]">{user.nickname}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-semibold">
                            {user.level}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">{user.account}</div>
                        <div className="flex items-center justify-between pt-1 text-xs">
                          <span className="text-[var(--text-secondary)]">
                            点数余额 <strong className="text-[var(--text-primary)]">{user.points} 点</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setUserMenuOpen(false);
                              setRechargeInitialTab('packages');
                              setNav('recharge');
                            }}
                            className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
                          >
                            优惠充值 →
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1 text-xs">
                        {[
                          {
                            label: '个人中心',
                            icon: <User size={14} />,
                            onClick: () => {
                              setUserMenuOpen(false);
                              setNav('profile');
                            },
                          },
                          {
                            label: '店铺绑定',
                            icon: <Store size={14} />,
                            onClick: () => {
                              setUserMenuOpen(false);
                              setNav('shops');
                            },
                          },
                          {
                            label: '推荐好友 得积分',
                            icon: <Share2 size={14} className="text-[var(--accent)]" />,
                            onClick: () => setUserMenuMode('referral'),
                          },
                          {
                            label: `自动下载位置（${user.auto_download ? '已开' : '已关'}）`,
                            icon: <FolderDown size={14} />,
                            onClick: () => {
                              setUserMenuOpen(false);
                              setAutoDlModalOpen(true);
                            },
                          },
                          {
                            label: '联系客服 / 意见反馈',
                            icon: <Headphones size={14} />,
                            onClick: () => {
                              setUserMenuOpen(false);
                              setSupportModalOpen(true);
                            },
                          },
                        ].map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            onClick={item.onClick}
                            className="w-full px-3 py-2 rounded-xl text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] flex items-center gap-2.5 cursor-pointer"
                          >
                            <span className="text-[var(--text-muted)]">{item.icon}</span>
                            {item.label}
                          </button>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-[var(--border-subtle)]">
                        <button
                          type="button"
                          onClick={() => void handleLogout()}
                          className="w-full h-8 rounded-xl text-xs text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <LogOut size={13} /> 退出登录
                        </button>
                      </div>
                    </>
                  ) : (
                    /* Inline Referral Panel matching gaoxing.meifannao.cn */
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setUserMenuMode('menu')}
                        className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <ArrowLeft size={13} /> 返回账号菜单
                      </button>
                      <div>
                        <div className="text-sm font-bold text-[var(--text-primary)]">推荐好友得积分</div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
                          奖励 = 首充本金积分 × 0.5；每位好友仅奖励一次，单次最高 1000 积分，有效期 30 天。
                        </p>
                      </div>
                      {referral && (
                        <>
                          <div className="flex gap-1.5">
                            <input
                              readOnly
                              value={referral.referralUrl}
                              className="flex-1 h-8 px-2.5 rounded-lg studio-surface-2 text-[11px] text-[var(--text-primary)] outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(referral.referralUrl);
                                showToast('专属邀请链接已复制 ✓', 'success');
                              }}
                              className="h-8 px-2.5 rounded-lg bg-[var(--accent)] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy size={11} /> 复制
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-center">
                            <div className="p-2 rounded-xl studio-surface-2">
                              <div className="text-base font-bold text-[var(--text-primary)]">{referral.invitedCount}</div>
                              <div className="text-[10px] text-[var(--text-muted)]">已邀请好友</div>
                            </div>
                            <div className="p-2 rounded-xl studio-surface-2">
                              <div className="text-base font-bold text-[var(--accent)]">{referral.totalEarnedPoints}</div>
                              <div className="text-[10px] text-[var(--text-muted)]">累计得点</div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleSimulateReferral()}
                            className="w-full h-8 rounded-xl studio-surface-2 text-[11px] text-[var(--accent)] font-semibold hover:border-[var(--accent)] cursor-pointer"
                          >
                            模拟好友首充测试（+495 点）
                          </button>

                          <div className="max-h-28 overflow-y-auto space-y-1 text-[11px]">
                            {referral.records.length === 0 ? (
                              <div className="text-center text-[var(--text-muted)] py-2">暂无邀请记录</div>
                            ) : (
                              referral.records.map((r) => (
                                <div key={r.id} className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                                  <span className="text-[var(--text-secondary)]">{r.invitee_account}</span>
                                  <span className="text-emerald-400 font-semibold">+{r.reward_points}</span>
                                </div>
                              ))
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Responsive Floating Dock */}
      <nav
        aria-label="主导航"
        className="fixed z-30 bottom-4 left-1/2 -translate-x-1/2 md:left-5 md:top-1/2 md:bottom-auto md:translate-x-0 md:-translate-y-1/2"
      >
        <div className="studio-popover rounded-[24px] p-1.5 flex flex-row md:flex-col items-center gap-1">
          {dockItems.map((item) => {
            const active = nav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'plugin') {
                    setExtensionModalOpen(true);
                    return;
                  }
                  if (item.id === 'history' && !user) {
                    setAuthModalOpen(true);
                    return;
                  }
                  setNav(item.id);
                }}
                className={`w-[62px] md:w-[58px] py-2.5 rounded-[18px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)]/70'
                }`}
              >
                {item.icon}
                <span className="text-[11px] leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Views */}
      <main className="flex-1 md:pl-20">
        {nav === 'create' && (
          <CreateStudio
            activeTab={createTab}
            onChangeTab={setCreateTab}
            settings={settings}
            pendingReference={pendingRef}
            onConsumePendingReference={() => setPendingRef(null)}
            onSubmitTask={handleSubmitTask}
            onToast={showToast}
          />
        )}
        {nav === 'tasks' && (
          <TaskCenter
            user={user}
            onRequireLogin={() => setAuthModalOpen(true)}
            onNewCreation={() => setNav('create')}
            onGoHistory={() => setNav('history')}
            onPreviewAsset={setPreviewAsset}
            onToast={showToast}
          />
        )}
        {nav === 'history' && (
          <HistoryGallery
            user={user}
            onRequireLogin={() => setAuthModalOpen(true)}
            onNewCreation={() => setNav('create')}
            onPreviewAsset={setPreviewAsset}
            onUseAsReference={handleUseAssetAsRef}
            onToast={showToast}
          />
        )}
        {nav === 'settings' && (
          <SettingsView settings={settings} onUpdated={setSettings} onToast={showToast} />
        )}
        {nav === 'profile' && (
          <ProfileView
            user={user}
            onRequireLogin={() => setAuthModalOpen(true)}
            onGoRecharge={(t) => {
              setRechargeInitialTab(t || 'packages');
              setNav('recharge');
            }}
            onGoShops={() => setNav('shops')}
          />
        )}
        {nav === 'recharge' && (
          <RechargeView
            user={user}
            initialTab={rechargeInitialTab}
            onRequireLogin={() => setAuthModalOpen(true)}
            onPointsUpdated={() => void refreshProfile()}
            onToast={showToast}
          />
        )}
        {nav === 'shops' && (
          <ShopBindingView
            user={user}
            onRequireLogin={() => setAuthModalOpen(true)}
            onBackToCreate={() => setNav('create')}
            onToast={showToast}
          />
        )}
      </main>

      <footer className="md:pl-20 pb-24 md:pb-6 pt-2 text-center text-[11px] text-[var(--text-muted)] select-none">
        本站为独立第三方电商素材创作工坊 · 支持 Demo 与真实 Gemini / OpenAI API 接入
      </footer>

      {/* Toast Stack */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2 rounded-full text-xs font-medium shadow-lg backdrop-blur-md border ${
              t.tone === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
                : t.tone === 'error'
                  ? 'bg-red-950/90 border-red-500/40 text-red-200'
                  : 'bg-zinc-900/90 border-white/15 text-white'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>

      {/* Modals */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLoggedIn={(u, isNew) => {
          setUser(u);
          void refreshProfile();
          showToast(isNew ? `欢迎加入，已自动赠送 ${u.points} 体验积分 ✓` : `欢迎回来，${u.nickname} ✓`, 'success');
        }}
        onToast={showToast}
      />

      <ImageLightbox
        asset={previewAsset}
        onClose={() => setPreviewAsset(null)}
        onUseAsReference={handleUseAssetAsRef}
        onToast={showToast}
      />

      <ExtensionModal
        open={extensionModalOpen}
        connectedVersion={extVersion}
        onClose={() => setExtensionModalOpen(false)}
        onCheckConnection={() => {
          window.postMessage({ type: 'ECOM_STUDIO_EXT_PING' }, '*');
          showToast(extVersion ? `扩展 v${extVersion} 连接正常 ✓` : '暂未检测到扩展，请按步骤加载解压目录后刷新页面');
        }}
        onToast={showToast}
      />

      {/* 自动下载 Modal */}
      {autoDlModalOpen && user && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAutoDlModalOpen(false)}
        >
          <div
            className="studio-card w-full max-w-md rounded-3xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text-primary)]">自动下载</h3>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setAutoDlModalOpen(false)}
                className="w-8 h-8 rounded-full studio-surface-2 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 rounded-2xl studio-surface-2 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">自动下载到电脑</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  {user.auto_download ? '已开启 · 每张成品生成完毕后自动下载' : '已关闭 · 生成的图不会自动下载到电脑'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleAutoDownload()}
                className={`h-8 px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  user.auto_download ? 'bg-emerald-500 text-white' : 'bg-[var(--accent)] text-white'
                }`}
              >
                {user.auto_download ? '关闭' : '点击开启'}
              </button>
            </div>

            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              云端素材保留 2 天，关闭期间生成的图仅保存在历史记录中；需要批量归档也可在「创作历史」中使用「批量选择 → 一键打包 ZIP 下载」。
            </p>
          </div>
        </div>
      )}

      {/* 联系客服 / 意见反馈 Modal */}
      {supportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSupportModalOpen(false)}
        >
          <div
            className="studio-card w-full max-w-sm rounded-3xl p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text-primary)]">联系客服 / 意见反馈</h3>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setSupportModalOpen(false)}
                className="w-8 h-8 rounded-full studio-surface-2 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="w-40 h-40 mx-auto rounded-2xl studio-surface-2 flex flex-col items-center justify-center gap-2 border border-dashed border-[var(--border-strong)]">
              <Headphones size={34} className="text-[var(--accent)]" />
              <span className="text-xs text-[var(--text-muted)]">替换为你的企微二维码</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              可在源码 <code className="px-1 rounded studio-surface-2">App.tsx</code> 中替换为你的真实微信客服二维码图片，或提交 GitHub Issue 反馈需求。
            </p>
            <a
              href="https://github.com/ayaily/ecom-studio/issues"
              target="_blank"
              rel="noreferrer"
              className="w-full h-9 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              前往 GitHub 反馈 <ExternalLink size={12} />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
