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
  PlusCircle,
  ChevronDown,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import type {
  AssetItem,
  CreateTab,
  MainNav,
  PointsLogItem,
  PublicAISettings,
  TaskItem,
  UploadedImage,
  UserInfo,
} from './types';
import { BrandIcon } from './components/BrandIcon';
import { CreateStudio } from './components/CreateStudio';
import { TaskCenter } from './components/TaskCenter';
import { HistoryGallery } from './components/HistoryGallery';
import { SettingsView } from './components/SettingsView';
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

  const [user, setUser] = useState<UserInfo | null>(null);
  const [pointsLog, setPointsLog] = useState<PointsLogItem[]>([]);
  const [settings, setSettings] = useState<PublicAISettings | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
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
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('ecom_studio_theme', theme);
  }, [theme]);

  const refreshProfile = async () => {
    if (!getStoredToken()) return;
    try {
      const res = await api.me();
      setUser(res.user);
      setPointsLog(res.pointsLog);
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

  const handleTopupDemo = async () => {
    try {
      const res = await api.topupDemo();
      showToast(res.message, 'success');
      await refreshProfile();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '充值失败', 'error');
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
    setPointsLog([]);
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

  const dockItems: Array<{ id: MainNav; label: string; icon: React.ReactNode }> = [
    { id: 'create', label: '创作', icon: <Sparkles size={18} /> },
    { id: 'tasks', label: '任务', icon: <ListTodo size={18} /> },
    { id: 'history', label: '历史', icon: <History size={18} /> },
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
      {/* Top Global Header matching gaoxing.meifannao.cn */}
      <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between bg-[var(--bg-page)]/85 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setNav('create')}
          className="inline-flex items-center gap-2.5 cursor-pointer group"
          title="灵图素材 v1.0（点回创作）"
        >
          <BrandIcon size={28} />
          <span className="text-[15px] font-bold tracking-tight text-[var(--text-primary)]">灵图素材</span>
        </button>

        <div className="flex items-center gap-2">
          {/* Active AI Engine Status Pill */}
          <button
            type="button"
            onClick={() => setNav('settings')}
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl studio-card text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            title="点击切换 Demo / Gemini / OpenAI API"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                activeEngineLabel === 'Demo 模式' ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            {activeEngineLabel}
          </button>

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

          {/* Account / Login Pill */}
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
                onClick={() => setUserMenuOpen((v) => !v)}
                className="h-9 px-3 rounded-xl studio-card inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1 text-[var(--accent)] font-semibold">
                  <Sparkles size={12} /> {user.points} 点
                </span>
                <span className="hidden sm:inline text-[var(--text-secondary)] max-w-[90px] truncate">
                  {user.nickname}
                </span>
                <ChevronDown size={13} className="text-[var(--text-muted)]" />
              </button>

              {userMenuOpen && (
                <div className="studio-popover absolute right-0 top-11 z-40 w-72 rounded-2xl p-3 space-y-3">
                  <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
                    <div>
                      <div className="text-sm font-bold text-[var(--text-primary)]">{user.nickname}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{user.account}</div>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-semibold">
                      {user.level}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCheckin()}
                      className="h-8 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1 hover:border-[var(--accent)] cursor-pointer"
                    >
                      <Gift size={13} className="text-[var(--accent)]" />
                      {user.checkedInToday ? '今日已签' : '签到 +20'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTopupDemo()}
                      className="h-8 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1 hover:border-[var(--accent)] cursor-pointer"
                    >
                      <PlusCircle size={13} className="text-emerald-400" />
                      模拟 +100
                    </button>
                  </div>

                  {pointsLog.length > 0 && (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
                      <div className="text-[11px] text-[var(--text-muted)]">最近积分明细</div>
                      {pointsLog.slice(0, 6).map((log) => (
                        <div key={log.id} className="flex items-center justify-between text-[11px] gap-2">
                          <span className="text-[var(--text-secondary)] truncate">{log.reason}</span>
                          <span
                            className={`font-semibold shrink-0 ${
                              log.delta >= 0 ? 'text-emerald-400' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {log.delta >= 0 ? `+${log.delta}` : log.delta}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="w-full h-8 rounded-xl text-xs text-[var(--text-muted)] hover:text-red-400 hover:bg-red-500/10 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <LogOut size={13} /> 退出登录
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Responsive Floating Dock: Left vertical pill on desktop, bottom horizontal pill on mobile */}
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
                  if (item.id === 'history' && !user) {
                    setAuthModalOpen(true);
                    return;
                  }
                  setNav(item.id);
                }}
                className={`w-[68px] md:w-[58px] py-2.5 rounded-[18px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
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

      {/* Main Content */}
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
            onPreviewAsset={setPreviewAsset}
            onUseAsReference={handleUseAssetAsRef}
            onToast={showToast}
          />
        )}
        {nav === 'settings' && (
          <SettingsView settings={settings} onUpdated={setSettings} onToast={showToast} />
        )}
      </main>

      {/* Clean Document-Flow Footer Disclaimer */}
      <footer className="md:pl-20 pb-24 md:pb-6 pt-2 text-center text-[11px] text-[var(--text-muted)] select-none">
        本站为本地独立第三方电商素材创作工具 · 支持 Demo 与真实 AI API 接入
      </footer>

      {/* Toast Stack */}
      <div className="fixed top-18 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none">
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
    </div>
  );
}
