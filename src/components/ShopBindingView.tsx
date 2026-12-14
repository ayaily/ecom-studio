import React, { useEffect, useState } from 'react';
import { Store, Plus, Trash2, UserPlus, X, ArrowUpRight } from 'lucide-react';
import { api } from '../api';
import type { ShopBinding, UserInfo } from '../types';

interface ShopBindingViewProps {
  user: UserInfo | null;
  onRequireLogin: () => void;
  onBackToCreate: () => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const ShopBindingView: React.FC<ShopBindingViewProps> = ({
  user,
  onRequireLogin,
  onBackToCreate,
  onToast,
}) => {
  const [shops, setShops] = useState<ShopBinding[]>([]);
  const [shopName, setShopName] = useState('');
  const [platform, setPlatform] = useState<'淘宝' | '天猫' | '抖店' | '小红书'>('淘宝');
  const [shopIdInput, setShopIdInput] = useState('');
  const [shareInputMap, setShareInputMap] = useState<Record<string, string>>({});

  const loadShops = async () => {
    if (!user) return;
    try {
      const res = await api.listShops();
      setShops(res.shops);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadShops();
  }, [user]);

  const handleAddShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      onToast('请输入店铺名称', 'error');
      return;
    }
    try {
      await api.createShop({ shop_name: shopName.trim(), platform, shop_id: shopIdInput.trim(), role: 'owner' });
      setShopName('');
      setShopIdInput('');
      await loadShops();
      onToast('店铺绑定成功 ✓', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '绑定失败', 'error');
    }
  };

  const handleAddSharedAccount = async (shop: ShopBinding) => {
    const val = (shareInputMap[shop.id] || '').trim();
    if (!val) return;
    const next = Array.from(new Set([...shop.shared_accounts, val]));
    try {
      await api.updateShopShared(shop.id, next);
      setShareInputMap((m) => ({ ...m, [shop.id]: '' }));
      await loadShops();
      onToast(`已添加共享账号 ${val} ✓`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '添加失败', 'error');
    }
  };

  const handleRemoveShared = async (shop: ShopBinding, acc: string) => {
    const next = shop.shared_accounts.filter((a) => a !== acc);
    await api.updateShopShared(shop.id, next);
    await loadShops();
  };

  const handleDeleteShop = async (id: string) => {
    await api.deleteShop(id);
    await loadShops();
    onToast('已解绑店铺');
  };

  if (!user) {
    return (
      <div className="w-full max-w-[920px] mx-auto px-4 pt-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-[var(--text-primary)]">店铺绑定</h2>
        <p className="text-sm text-[var(--text-muted)]">登录后管理已订阅店铺与千牛多账号共享成员</p>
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

  const myShops = shops.filter((s) => s.role === 'owner');
  const sharedToMe = shops.filter((s) => s.role === 'shared');

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 pt-6 pb-28 md:pb-16 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">店铺绑定</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            管理已订阅店铺的共享账号，以及查看共享给我的店铺。
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToCreate}
          className="h-9 px-4 rounded-xl studio-card text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
        >
          返回创作 <ArrowUpRight size={13} />
        </button>
      </div>

      {/* Add Shop Form */}
      <form onSubmit={(e) => void handleAddShop(e)} className="studio-card rounded-2xl p-4 flex flex-wrap gap-2.5 items-center">
        <select
          value={platform}
          onChange={(e) => setPlatform(e.target.value as '淘宝' | '天猫' | '抖店' | '小红书')}
          className="h-9 px-3 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
        >
          <option value="淘宝">淘宝 / 千牛</option>
          <option value="天猫">天猫旗舰店</option>
          <option value="抖店">抖音小店</option>
          <option value="小红书">小红书店铺</option>
        </select>
        <input
          type="text"
          value={shopName}
          onChange={(e) => setShopName(e.target.value)}
          placeholder="输入店铺名称（如：极简女装集合店）"
          className="flex-1 min-w-[180px] h-9 px-3 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
        />
        <input
          type="text"
          value={shopIdInput}
          onChange={(e) => setShopIdInput(e.target.value)}
          placeholder="店铺 ID（选填）"
          className="w-36 h-9 px-3 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
        />
        <button
          type="submit"
          className="h-9 px-4 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus size={14} /> 绑定新店铺
        </button>
      </form>

      {/* 我的店铺 */}
      <section className="studio-card rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Store size={15} className="text-[var(--accent)]" /> 我的店铺（{myShops.length}）
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            你是这些店铺的订阅管理账号。添加共享账号后，对方登录同一家千牛店铺即可直接使用，无需再次购买。
          </p>
        </div>

        {myShops.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--text-muted)]">暂未绑定自有店铺</div>
        ) : (
          <div className="space-y-3">
            {myShops.map((shop) => (
              <div key={shop.id} className="p-4 rounded-2xl studio-surface-2 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
                      {shop.platform}
                    </span>
                    <span className="text-sm font-bold text-[var(--text-primary)]">{shop.shop_name}</span>
                    <span className="text-xs text-[var(--text-muted)]">ID: {shop.shop_id}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-emerald-400">有效期至 {shop.expires_at}</span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteShop(shop.id)}
                      className="text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                      title="解绑"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Shared Sub-Accounts */}
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[var(--text-muted)]">共享成员：</span>
                    {shop.shared_accounts.length === 0 ? (
                      <span className="text-[11px] text-[var(--text-muted)]">暂无</span>
                    ) : (
                      shop.shared_accounts.map((acc) => (
                        <span
                          key={acc}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-primary)]"
                        >
                          {acc}
                          <button
                            type="button"
                            onClick={() => void handleRemoveShared(shop, acc)}
                            className="text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                          >
                            <X size={11} />
                          </button>
                        </span>
                      ))
                    )}
                  </div>

                  <div className="flex gap-2 max-w-sm">
                    <input
                      type="text"
                      value={shareInputMap[shop.id] || ''}
                      onChange={(e) => setShareInputMap((m) => ({ ...m, [shop.id]: e.target.value }))}
                      placeholder="添加共享子账号手机号/千牛号"
                      className="flex-1 h-8 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddSharedAccount(shop)}
                      className="h-8 px-3 rounded-lg bg-[var(--accent)] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <UserPlus size={12} /> 添加
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 共享给我的店铺 */}
      <section className="studio-card rounded-2xl p-5 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-[var(--text-primary)]">共享给我的店铺（{sharedToMe.length}）</h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            这些店铺由其他账号订阅并把你加为共享成员，你无需再次购买；登录同一家千牛店铺即可使用。
          </p>
        </div>
        {sharedToMe.length === 0 && (
          <div className="py-6 text-center text-xs text-[var(--text-muted)]">暂无他人共享给你的店铺</div>
        )}
      </section>
    </div>
  );
};
