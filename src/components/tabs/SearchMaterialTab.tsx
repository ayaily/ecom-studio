import React, { useState } from 'react';
import { Sparkles, Loader2, Wand2 } from 'lucide-react';
import { api } from '../../api';
import type { TaskItem, UploadedImage } from '../../types';
import { UploadSlot } from '../UploadSlot';

interface SearchMaterialTabProps {
  onSubmitTask: (payload: {
    type: TaskItem['type'];
    title?: string;
    prompt?: string;
    params?: Record<string, unknown>;
    inputFiles?: string[];
  }) => Promise<boolean>;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const SearchMaterialTab: React.FC<SearchMaterialTabProps> = ({ onSubmitTask, onToast }) => {
  const [mode, setMode] = useState<'shop' | 'replica'>('shop');
  const [submitting, setSubmitting] = useState(false);

  // Mode 1: 店铺链接
  const [linksText, setLinksText] = useState('');
  const [shopRatio, setShopRatio] = useState<'3:4' | '1:1'>('3:4');
  const [mainImageIndex, setMainImageIndex] = useState(1);

  // Mode 2: 复刻模式
  const [mainProduct, setMainProduct] = useState<UploadedImage[]>([]);
  const [refImages, setRefImages] = useState<UploadedImage[]>([]);
  const [replicaPrompt, setReplicaPrompt] = useState('');
  const [replicaRatio, setReplicaRatio] = useState<'3:4' | '1:1'>('3:4');
  const [garmentPart, setGarmentPart] = useState<'自动' | '上衣' | '下装' | '全身'>('自动');
  const [polishing, setPolishing] = useState(false);

  const linkLines = linksText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 20);
  const shopCost = Math.max(1, linkLines.length) * 18;

  const handlePolish = async () => {
    setPolishing(true);
    try {
      const res = await api.polishPrompt(replicaPrompt, `电商搜推素材复刻（服饰部位：${garmentPart}）`);
      setReplicaPrompt(res.polished);
      onToast('提示词润色完成 ✓', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '润色失败', 'error');
    } finally {
      setPolishing(false);
    }
  };

  const handleSubmitShop = async () => {
    if (linkLines.length === 0) {
      onToast('请先粘贴至少一条商品链接或商品 ID', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const extracted = await api.extractLinks(linkLines.join('\n'));
      const firstImages = extracted.items.map((it) => it.images[Math.min(mainImageIndex - 1, it.images.length - 1)]).filter(Boolean);
      await onSubmitTask({
        type: 'search_material',
        title: `搜推素材 · 店铺链接 (${linkLines.length} 款 · 主图第${mainImageIndex}张)`,
        prompt: `店铺链接搜推高点击素材套图，取第 ${mainImageIndex} 张主图生成高转化搜索与猜你喜欢推荐图 + 种草卖点文案`,
        params: {
          mode: 'shop',
          aspectRatio: shopRatio,
          mainImageIndex,
          linkCount: linkLines.length,
        },
        inputFiles: firstImages,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReplica = async () => {
    if (mainProduct.length === 0) {
      onToast('请先上传商品主图（必填）', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitTask({
        type: 'search_material',
        title: `搜推素材复刻 · 服饰部位 ${garmentPart}`,
        prompt: replicaPrompt.trim(),
        params: {
          mode: 'replica',
          aspectRatio: replicaRatio,
          garmentPart,
        },
        inputFiles: [...mainProduct.map((p) => p.url), ...refImages.map((r) => r.url)],
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="studio-card rounded-[24px] p-5 shadow-sm">
      <div className="flex items-center gap-1.5 mb-4">
        {[
          { id: 'shop' as const, label: '店铺链接' },
          { id: 'replica' as const, label: '复刻模式' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setMode(t.id)}
            className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
              mode === t.id
                ? 'bg-[var(--pill-active-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {mode === 'shop' ? (
        <div className="space-y-4">
          <textarea
            rows={5}
            value={linksText}
            onChange={(e) => setLinksText(e.target.value)}
            placeholder={`粘贴商品链接或商品 ID，一行一个（最多 20 个）\n例如：\nhttps://item.taobao.com/item.htm?id=8123456789`}
            className="w-full rounded-2xl p-4 studio-surface-2 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none resize-none"
          />

          <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="h-9 px-3 rounded-xl studio-surface-2 text-[var(--text-muted)] inline-flex items-center">
                出图 AI 引擎 · 文案智能配文
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl studio-surface-2">
                <span className="px-2 text-[var(--text-muted)]">比例</span>
                {(['3:4', '1:1'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setShopRatio(r)}
                    className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                      shopRatio === r ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <select
                value={mainImageIndex}
                onChange={(e) => setMainImageIndex(Number(e.target.value))}
                className="h-9 px-3 rounded-xl studio-surface-2 text-[var(--text-primary)] outline-none cursor-pointer"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    商品主图 第 {n} 张
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setLinksText('https://item.taobao.com/item.htm?id=8123456789')}
                className="h-9 px-3 rounded-xl studio-surface-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                填入示例
              </button>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                <Sparkles size={13} className="text-[var(--accent)]" />约 基础 {shopCost} 点
              </span>
              <button
                type="button"
                disabled={submitting || linkLines.length === 0}
                onClick={() => void handleSubmitShop()}
                className="h-9 px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: submitting || linkLines.length === 0 ? 'var(--cta-disabled-bg)' : 'var(--cta-bg)',
                  color: submitting || linkLines.length === 0 ? 'var(--cta-disabled-text)' : 'var(--cta-text)',
                }}
              >
                {submitting && <Loader2 size={14} className="animate-spin" />}
                生成
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex gap-3">
              <UploadSlot
                label="商品主图"
                subLabel="必填"
                images={mainProduct}
                onChange={setMainProduct}
                onError={(m) => onToast(m, 'error')}
              />
              <UploadSlot
                label="参考图"
                subLabel={`选填 · ${refImages.length}/3`}
                multiple
                maxCount={3}
                images={refImages}
                onChange={setRefImages}
                onError={(m) => onToast(m, 'error')}
              />
            </div>

            <div className="flex-1 flex flex-col min-h-[132px]">
              <textarea
                value={replicaPrompt}
                onChange={(e) => setReplicaPrompt(e.target.value)}
                placeholder="输入搜推创意方向（选填）：如 秋季通勤街拍感、突出垂坠面料质感、极简高端主图..."
                className="w-full flex-1 bg-transparent resize-none outline-none text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                rows={4}
              />
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => void handlePolish()}
                  disabled={polishing}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                >
                  {polishing ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
                  AI 润色提示词
                </button>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl studio-surface-2">
                <span className="px-2 text-[var(--text-muted)]">比例</span>
                {(['3:4', '1:1'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReplicaRatio(r)}
                    className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                      replicaRatio === r ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl studio-surface-2">
                <span className="px-2 text-[var(--text-muted)]">服饰部位</span>
                {(['自动', '上衣', '下装', '全身'] as const).map((part) => (
                  <button
                    key={part}
                    type="button"
                    onClick={() => setGarmentPart(part)}
                    className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                      garmentPart === part ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {part}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                <Sparkles size={13} className="text-[var(--accent)]" />约 12 点
              </span>
              <button
                type="button"
                disabled={submitting || mainProduct.length === 0}
                onClick={() => void handleSubmitReplica()}
                className="h-9 px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: submitting || mainProduct.length === 0 ? 'var(--cta-disabled-bg)' : 'var(--cta-bg)',
                  color: submitting || mainProduct.length === 0 ? 'var(--cta-disabled-text)' : 'var(--cta-text)',
                }}
              >
                {submitting && <Loader2 size={14} className="animate-spin" />}
                生成
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
