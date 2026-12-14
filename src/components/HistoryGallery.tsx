import React, { useEffect, useState } from 'react';
import { Heart, Download, Trash2, ImagePlus, Search, Loader2 } from 'lucide-react';
import { api } from '../api';
import { MODULE_LABELS } from '../data/showcases';
import type { AssetItem, UserInfo } from '../types';

interface HistoryGalleryProps {
  user: UserInfo | null;
  onRequireLogin: () => void;
  onPreviewAsset: (asset: AssetItem) => void;
  onUseAsReference: (asset: AssetItem) => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const HistoryGallery: React.FC<HistoryGalleryProps> = ({
  user,
  onRequireLogin,
  onPreviewAsset,
  onUseAsReference,
  onToast,
}) => {
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('all');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [search, setSearch] = useState('');

  const loadAssets = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.listAssets({
        moduleType: moduleFilter,
        favoriteOnly,
        q: search,
      });
      setAssets(res.assets);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAssets();
  }, [user, moduleFilter, favoriteOnly]);

  const handleToggleFav = async (asset: AssetItem) => {
    try {
      const res = await api.toggleFavorite(asset.id);
      setAssets((prev) => prev.map((a) => (a.id === asset.id ? { ...a, is_favorite: res.is_favorite } : a)));
    } catch (err) {
      onToast(err instanceof Error ? err.message : '操作失败', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteAsset(id);
      setAssets((prev) => prev.filter((a) => a.id !== id));
      onToast('已删除该素材', 'default');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  if (!user) {
    return (
      <div className="w-full max-w-[920px] mx-auto px-4 pt-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-[var(--text-primary)]">创作历史</h2>
        <p className="text-sm text-[var(--text-muted)]">登录后即可查看、收藏、下载并一键复用历史生成素材</p>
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

  return (
    <div className="w-full max-w-[1040px] mx-auto px-4 pt-6 pb-28 md:pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">创作历史</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">共保存 {assets.length} 张作品，支持原图下载与一键设为参考图</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void loadAssets();
              }}
              placeholder="搜索提示词或文案..."
              className="h-9 w-48 pl-8 pr-3 rounded-xl studio-card text-xs text-[var(--text-primary)] outline-none"
            />
          </div>
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="h-9 px-3 rounded-xl studio-card text-xs text-[var(--text-primary)] outline-none cursor-pointer"
          >
            <option value="all">全部模块</option>
            {Object.entries(MODULE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setFavoriteOnly((v) => !v)}
            className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              favoriteOnly
                ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                : 'studio-card text-[var(--text-secondary)]'
            }`}
          >
            <Heart size={13} className={favoriteOnly ? 'fill-current' : ''} /> 仅看收藏
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="animate-spin text-[var(--text-muted)]" />
        </div>
      ) : assets.length === 0 ? (
        <div className="py-20 text-center text-sm text-[var(--text-muted)]">
          暂无符合条件的创作素材，快去「创作」生成第一组商品图吧
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {assets.map((asset) => (
            <div
              key={asset.id}
              className="group studio-card rounded-2xl overflow-hidden flex flex-col transition-transform hover:-translate-y-0.5"
            >
              <div className="relative aspect-[3/4] bg-[var(--bg-surface-2)] overflow-hidden">
                <img
                  src={asset.url}
                  alt={asset.caption}
                  onClick={() => onPreviewAsset(asset)}
                  className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/65 text-[10px] text-white font-medium">
                  {MODULE_LABELS[asset.module_type] || asset.module_type}
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggleFav(asset)}
                  className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer ${
                    asset.is_favorite ? 'bg-[var(--accent)] text-white' : 'bg-black/55 text-white/80 hover:bg-black/75'
                  }`}
                >
                  <Heart size={13} className={asset.is_favorite ? 'fill-current' : ''} />
                </button>
              </div>
              <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                  {asset.caption || asset.prompt || '生成作品'}
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => onUseAsReference(asset)}
                    className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ImagePlus size={12} /> 当参考图
                  </button>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={asset.url}
                      download={`${asset.id}.png`}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      title="下载原图"
                    >
                      <Download size={13} />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleDelete(asset.id)}
                      className="p-1 text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                      title="删除"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
