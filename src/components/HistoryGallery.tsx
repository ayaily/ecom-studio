import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import {
  Heart,
  Download,
  Trash2,
  ImagePlus,
  Search,
  Loader2,
  Plus,
  CheckSquare,
  Square,
  FolderArchive,
  CheckCircle2,
  RotateCcw,
  Play,
  Send,
} from 'lucide-react';
import { api } from '../api';
import { MODULE_LABELS } from '../data/showcases';
import type { AssetItem, TaskItem, UserInfo } from '../types';

interface HistoryGalleryProps {
  user: UserInfo | null;
  onRequireLogin: () => void;
  onNewCreation: () => void;
  onPreviewAsset: (asset: AssetItem) => void;
  onUseAsReference: (asset: AssetItem) => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

const PUBLISH_LABELS: Record<string, string> = {
  published: '已发齐',
  partial: '部分已发布',
  unpublished: '未发布',
};

export const HistoryGallery: React.FC<HistoryGalleryProps> = ({
  user,
  onRequireLogin,
  onNewCreation,
  onPreviewAsset,
  onUseAsReference,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'assets' | 'failed'>('assets');
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [failedTasks, setFailedTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [moduleFilter, setModuleFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'yesterday'>('all');
  const [publishFilter, setPublishFilter] = useState<'all' | 'published' | 'partial' | 'unpublished'>('all');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [search, setSearch] = useState('');

  // Batch Selection
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zipping, setZipping] = useState(false);

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      if (subTab === 'assets') {
        const res = await api.listAssets({ moduleType: moduleFilter, favoriteOnly, q: search });
        setAssets(res.assets);
      } else {
        const res = await api.listTasks({ statusGroup: 'finished', type: moduleFilter, q: search });
        setFailedTasks(res.tasks.filter((t) => t.status === 'failed'));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [user, subTab, moduleFilter, favoriteOnly]);

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400 * 1000).toISOString().slice(0, 10);

  const visibleAssets = assets.filter((a) => {
    const d = (a.created_at || '').slice(0, 10);
    if (timeFilter === 'today' && d !== today) return false;
    if (timeFilter === 'yesterday' && d !== yesterday) return false;
    const pub = a.publish_status || 'unpublished';
    if (publishFilter !== 'all' && pub !== publishFilter) return false;
    return true;
  });

  const visibleFailed = failedTasks.filter((t) => {
    const d = (t.created_at || '').slice(0, 10);
    if (timeFilter === 'today' && d !== today) return false;
    if (timeFilter === 'yesterday' && d !== yesterday) return false;
    return true;
  });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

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
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      onToast('已删除该素材');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  const handleBatchZip = async (idsToZip: string[]) => {
    const targets = visibleAssets.filter((a) => idsToZip.includes(a.id));
    if (targets.length === 0) {
      onToast('请先勾选至少 1 个素材', 'error');
      return;
    }
    setZipping(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < targets.length; i++) {
        const item = targets[i];
        const ext = item.kind === 'video' ? 'webm' : 'png';
        const resp = await fetch(item.url);
        const blob = await resp.blob();
        zip.file(`${i + 1}_${item.module_type}_${item.id}.${ext}`, blob);
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const dlUrl = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `灵图素材_${targets.length}项_${today}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(dlUrl);
      onToast(`已打包下载 ${targets.length} 个素材（ZIP）✓`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ZIP 打包失败', 'error');
    } finally {
      setZipping(false);
    }
  };

  const handleBatchPublish = async (ids: string[]) => {
    if (ids.length === 0) return;
    try {
      await api.batchPublishAssets(ids, 'published');
      const set = new Set(ids);
      setAssets((prev) => prev.map((a) => (set.has(a.id) ? { ...a, publish_status: 'published' } : a)));
      onToast(`已将 ${ids.length} 项标记为「已发齐」✓`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '批量标记失败', 'error');
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      await api.batchDeleteAssets(selectedIds);
      const set = new Set(selectedIds);
      setAssets((prev) => prev.filter((a) => !set.has(a.id)));
      setSelectedIds([]);
      onToast(`已删除 ${set.size} 项素材`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '批量删除失败', 'error');
    }
  };

  const handleFillUnpublished = () => {
    const unpub = visibleAssets.filter((a) => (a.publish_status || 'unpublished') !== 'published');
    if (unpub.length === 0) {
      onToast('当前素材已全部发齐，无需补漏 ✓', 'success');
      return;
    }
    setSelectMode(true);
    setSelectedIds(unpub.map((u) => u.id));
    onToast(`已为你自动勾选 ${unpub.length} 项未发齐素材，可一键打包或标记发布`, 'success');
  };

  const handleRetryTask = async (id: string) => {
    try {
      await api.retryTask(id);
      onToast('已重新提交任务 ✓', 'success');
      void loadData();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '重试失败', 'error');
    }
  };

  if (!user) {
    return (
      <div className="w-full max-w-[920px] mx-auto px-4 pt-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-[var(--text-primary)]">创作历史</h2>
        <p className="text-sm text-[var(--text-muted)]">登录后即可查看、批量打包 ZIP 下载、收藏并复用历史生成素材</p>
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
    <div className="w-full max-w-[1060px] mx-auto px-4 pt-6 pb-28 md:pb-16">
      {/* Header matching gaoxing.meifannao.cn */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">创作历史</h1>
        <button
          type="button"
          onClick={onNewCreation}
          className="h-9 px-4 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus size={14} /> 新建创作
        </button>
      </div>

      {/* Sub-tabs: 生成素材 | 失败任务 + Retention Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] mb-5">
        <div className="flex items-center gap-6">
          {[
            { id: 'assets' as const, label: '生成素材' },
            { id: 'failed' as const, label: '失败任务' },
          ].map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSubTab(t.id);
                  setSelectMode(false);
                  setSelectedIds([]);
                }}
                className={`pb-3 text-sm font-medium relative cursor-pointer ${
                  active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
              >
                {t.label}
                {active && <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[var(--accent)]" />}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] text-[var(--text-muted)] pb-2">云端保留 2 天 · 本地浏览器长期留存</span>
      </div>

      {/* Filter + Batch Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void loadData();
              }}
              placeholder="搜索商品 ID / 提示词"
              className="h-9 w-44 sm:w-52 pl-8 pr-3 rounded-xl studio-card text-xs text-[var(--text-primary)] outline-none"
            />
          </div>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="h-9 px-3 rounded-xl studio-card text-xs text-[var(--text-primary)] outline-none cursor-pointer"
          >
            <option value="all">全部类型</option>
            {Object.entries(MODULE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value as 'all' | 'today' | 'yesterday')}
            className="h-9 px-3 rounded-xl studio-card text-xs text-[var(--text-primary)] outline-none cursor-pointer"
          >
            <option value="all">全部时间</option>
            <option value="today">今天</option>
            <option value="yesterday">昨天</option>
          </select>

          {subTab === 'assets' && (
            <>
              <select
                value={publishFilter}
                onChange={(e) => setPublishFilter(e.target.value as 'all' | 'published' | 'partial' | 'unpublished')}
                className="h-9 px-3 rounded-xl studio-card text-xs text-[var(--text-primary)] outline-none cursor-pointer"
              >
                <option value="all">发布状态</option>
                <option value="published">已发齐</option>
                <option value="partial">部分已发布</option>
                <option value="unpublished">未发布</option>
              </select>

              <button
                type="button"
                onClick={() => setFavoriteOnly((v) => !v)}
                className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                  favoriteOnly
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                    : 'studio-card text-[var(--text-secondary)]'
                }`}
              >
                <Heart size={13} className={favoriteOnly ? 'fill-current' : ''} /> 收藏
              </button>
            </>
          )}
        </div>

        {subTab === 'assets' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectMode((v) => !v);
                setSelectedIds([]);
              }}
              className={`h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer border ${
                selectMode
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                  : 'studio-card text-[var(--text-primary)]'
              }`}
            >
              <CheckSquare size={13} /> {selectMode ? '退出选择' : '批量选择'}
            </button>
            <button
              type="button"
              disabled={visibleAssets.length === 0}
              onClick={handleFillUnpublished}
              className="h-9 px-3 rounded-xl studio-card text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              一键补漏
            </button>
          </div>
        )}
      </div>

      {/* Batch Action Bar when Select Mode is Active */}
      {subTab === 'assets' && selectMode && (
        <div className="mb-5 p-3 rounded-2xl studio-surface-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.length === visibleAssets.length ? [] : visibleAssets.map((a) => a.id)
                )
              }
              className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer"
            >
              {selectedIds.length === visibleAssets.length && visibleAssets.length > 0 ? '取消全选' : '全选本页'}
            </button>
            <span className="text-[var(--text-muted)]">已选 {selectedIds.length} 项</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={zipping || selectedIds.length === 0}
              onClick={() => void handleBatchZip(selectedIds)}
              className="h-8 px-3.5 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              {zipping ? <Loader2 size={13} className="animate-spin" /> : <FolderArchive size={13} />}
              一键打包 ZIP 下载
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => void handleBatchPublish(selectedIds)}
              className="h-8 px-3 rounded-xl studio-card text-xs font-medium text-emerald-400 inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
            >
              <Send size={12} /> 标记已发布
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => void handleBatchDelete()}
              className="h-8 px-3 rounded-xl studio-card text-xs font-medium text-red-400 inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
            >
              <Trash2 size={12} /> 批量删除
            </button>
          </div>
        </div>
      )}

      {/* Body */}
      {loading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="animate-spin text-[var(--text-muted)]" />
        </div>
      ) : subTab === 'assets' ? (
        visibleAssets.length === 0 ? (
          <div className="py-20 text-center space-y-3">
            <p className="text-sm text-[var(--text-muted)]">还没有符合条件的生成成品</p>
            <button
              type="button"
              onClick={onNewCreation}
              className="h-9 px-5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
            >
              开始创作
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {visibleAssets.map((asset) => {
              const checked = selectedIds.includes(asset.id);
              const pubStatus = asset.publish_status || 'unpublished';
              return (
                <div
                  key={asset.id}
                  onClick={() => {
                    if (selectMode) toggleSelect(asset.id);
                  }}
                  className={`group studio-card rounded-2xl overflow-hidden flex flex-col transition-all ${
                    selectMode ? 'cursor-pointer' : 'hover:-translate-y-0.5'
                  } ${checked ? 'ring-2 ring-[var(--accent)]' : ''}`}
                >
                  <div className="relative aspect-[3/4] bg-[var(--bg-surface-2)] overflow-hidden">
                    {asset.kind === 'video' ? (
                      <div
                        onClick={() => !selectMode && onPreviewAsset(asset)}
                        className="w-full h-full relative cursor-pointer"
                      >
                        <video
                          src={asset.url}
                          muted
                          loop
                          playsInline
                          onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
                          onMouseLeave={(e) => e.currentTarget.pause()}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-xs">
                            <Play size={16} className="ml-0.5" />
                          </span>
                        </span>
                      </div>
                    ) : (
                      <img
                        src={asset.url}
                        alt={asset.caption}
                        onClick={() => !selectMode && onPreviewAsset(asset)}
                        className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-105"
                      />
                    )}

                    <div className="absolute top-2 left-2 flex flex-col gap-1">
                      <span className="px-2 py-0.5 rounded-md bg-black/65 text-[10px] text-white font-medium">
                        {MODULE_LABELS[asset.module_type] || asset.module_type}
                      </span>
                      {pubStatus === 'published' && (
                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/85 text-[10px] text-white font-medium inline-flex items-center gap-0.5 w-fit">
                          <CheckCircle2 size={10} /> {PUBLISH_LABELS[pubStatus]}
                        </span>
                      )}
                    </div>

                    {selectMode ? (
                      <span className="absolute top-2 right-2 w-6 h-6 rounded-lg bg-black/65 text-white flex items-center justify-center">
                        {checked ? <CheckSquare size={15} className="text-[var(--accent)]" /> : <Square size={15} />}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleFav(asset);
                        }}
                        className={`absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer ${
                          asset.is_favorite ? 'bg-[var(--accent)] text-white' : 'bg-black/55 text-white/80 hover:bg-black/75'
                        }`}
                      >
                        <Heart size={13} className={asset.is_favorite ? 'fill-current' : ''} />
                      </button>
                    )}
                  </div>

                  <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {asset.caption || asset.prompt || '生成作品'}
                    </p>
                    <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]">
                      {asset.kind === 'image' ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUseAsReference(asset);
                          }}
                          className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ImagePlus size={12} /> 当参考图
                        </button>
                      ) : (
                        <span className="text-[11px] text-[var(--accent)] font-medium">720p 视频</span>
                      )}
                      <div className="flex items-center gap-1.5">
                        <a
                          href={asset.url}
                          download={`${asset.id}.${asset.kind === 'video' ? 'webm' : 'png'}`}
                          onClick={(e) => e.stopPropagation()}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          title="下载"
                        >
                          <Download size={13} />
                        </a>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDelete(asset.id);
                          }}
                          className="p-1 text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                          title="删除"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : visibleFailed.length === 0 ? (
        <div className="py-20 text-center text-sm text-[var(--text-muted)]">暂无失败任务</div>
      ) : (
        <div className="space-y-3">
          {visibleFailed.map((t) => (
            <div key={t.id} className="studio-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-red-500/15 text-red-400 text-[11px] font-medium">
                    {MODULE_LABELS[t.type] || t.type}
                  </span>
                  <span className="text-sm font-semibold text-[var(--text-primary)]">{t.title}</span>
                </div>
                <p className="text-xs text-red-400/90">{t.error_message || '执行异常，积分已自动退回'}</p>
                <div className="text-[11px] text-[var(--text-muted)]">{t.created_at}</div>
              </div>
              <button
                type="button"
                onClick={() => void handleRetryTask(t.id)}
                className="h-8 px-3.5 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={13} /> 重新生成
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
