import React, { useState } from 'react';
import { Sparkles, Loader2, Plus, X } from 'lucide-react';
import { api } from '../../api';
import type { TaskItem, UploadedImage } from '../../types';
import { UploadSlot } from '../UploadSlot';

interface BuyerShowTabProps {
  onSubmitTask: (payload: {
    type: TaskItem['type'];
    title?: string;
    prompt?: string;
    params?: Record<string, unknown>;
    inputFiles?: string[];
  }) => Promise<boolean>;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const BuyerShowTab: React.FC<BuyerShowTabProps> = ({ onSubmitTask, onToast }) => {
  const [mode, setMode] = useState<'free' | 'replica'>('free');
  const [submitting, setSubmitting] = useState(false);

  // Free buyer show
  const [productImgs, setProductImgs] = useState<UploadedImage[]>([]);
  const [productName, setProductName] = useState('');
  const [extraPrompt, setExtraPrompt] = useState('');
  const [showMode, setShowMode] = useState<'product' | 'model'>('product');
  const [aspectRatio, setAspectRatio] = useState<'3:4' | '1:1'>('3:4');
  const [count, setCount] = useState<4 | 6 | 9>(9);

  // 1:1 Replica buyer show
  const [replicaProduct, setReplicaProduct] = useState<UploadedImage[]>([]);
  const [replicaRefs, setReplicaRefs] = useState<Array<UploadedImage | null>>([null, null, null, null, null]);
  const [replicaRatio, setReplicaRatio] = useState<'follow' | '3:4' | '1:1'>('follow');

  const freeCost = Math.max(4, Math.round((count / 9) * 12));
  const filledRefs = replicaRefs.filter((r): r is UploadedImage => Boolean(r));
  const replicaCost = filledRefs.length * 2;

  const handleUploadReplicaSlot = async (slotIdx: number, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) return;
    try {
      const uploaded = await api.uploadFiles(valid.slice(0, 5));
      setReplicaRefs((prev) => {
        const next = [...prev];
        let cursor = slotIdx;
        for (const img of uploaded) {
          while (cursor < 5 && next[cursor] && cursor !== slotIdx) cursor++;
          if (cursor < 5) {
            next[cursor] = img;
            cursor++;
          }
        }
        return next;
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : '上传参考图失败', 'error');
    }
  };

  const handleSubmitFree = async () => {
    if (productImgs.length === 0) {
      onToast('请先上传产品图（必填）', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitTask({
        type: 'buyer_show',
        title: `${showMode === 'model' ? '模特买家秀' : '产品买家秀'} · ${productName.trim() || '九宫格实拍'} (${count}张)`,
        prompt: extraPrompt.trim(),
        params: {
          showMode,
          productName: productName.trim(),
          aspectRatio,
          count,
        },
        inputFiles: productImgs.map((p) => p.url),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReplica = async () => {
    if (replicaProduct.length === 0 || filledRefs.length === 0) {
      onToast('请上传产品款式图和至少 1 张参考图', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitTask({
        type: 'buyer_show_replica',
        title: `买家秀 1:1 复刻 · ${filledRefs.length} 组`,
        params: {
          productImgs: replicaProduct.map((p) => p.url),
          refImgs: filledRefs.map((r) => r.url),
          aspectRatio: replicaRatio,
        },
        inputFiles: [...replicaProduct.map((p) => p.url), ...filledRefs.map((r) => r.url)],
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="studio-card rounded-[24px] p-5 shadow-sm">
      {/* Sub-mode tabs */}
      <div className="flex items-center gap-1.5 mb-5">
        {[
          { id: 'free' as const, label: '自由生成' },
          { id: 'replica' as const, label: '1:1 复刻' },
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

      {mode === 'free' ? (
        <div>
          <div className="flex flex-col sm:flex-row gap-4">
            <UploadSlot
              label="产品图"
              subLabel="必填"
              multiple
              maxCount={4}
              images={productImgs}
              onChange={setProductImgs}
              onError={(m) => onToast(m, 'error')}
            />
            <div className="flex-1 flex flex-col">
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="商品名称（选填，如：炒锅、针织连衣裙、桌面加湿器）"
                className="w-full bg-transparent outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] pb-3 border-b border-[var(--border-subtle)]"
              />
              <textarea
                value={extraPrompt}
                onChange={(e) => setExtraPrompt(e.target.value)}
                placeholder="补充要求（选填）：如 多拍点面料细节、场景放在阳台自然光、带开箱视角..."
                className="w-full flex-1 mt-3 bg-transparent resize-none outline-none text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                rows={3}
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex items-center p-1 rounded-xl studio-surface-2">
                {(
                  [
                    { id: 'product', label: '产品买家秀' },
                    { id: 'model', label: '模特买家秀' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setShowMode(opt.id)}
                    className={`px-3 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                      showMode === opt.id
                        ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl studio-surface-2">
                <span className="px-2 text-[var(--text-muted)]">比例</span>
                {(['3:4', '1:1'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspectRatio(r)}
                    className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                      aspectRatio === r
                        ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl studio-surface-2">
                <span className="px-2 text-[var(--text-muted)]">一次出</span>
                {([4, 6, 9] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCount(n)}
                    className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                      count === n ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {n}张
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                <Sparkles size={13} className="text-[var(--accent)]" />约 基础 {freeCost} 点
              </span>
              <button
                type="button"
                disabled={submitting || productImgs.length === 0}
                onClick={() => void handleSubmitFree()}
                className="h-9 px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                style={{
                  backgroundColor:
                    submitting || productImgs.length === 0 ? 'var(--cta-disabled-bg)' : 'var(--cta-bg)',
                  color: submitting || productImgs.length === 0 ? 'var(--cta-disabled-text)' : 'var(--cta-text)',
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
          <div className="flex flex-wrap items-start gap-3">
            <UploadSlot
              label="产品款式图"
              subLabel="必填"
              images={replicaProduct}
              onChange={setReplicaProduct}
              onError={(m) => onToast(m, 'error')}
            />
            <div className="flex-1 flex flex-wrap gap-2.5">
              {replicaRefs.map((slot, idx) =>
                slot ? (
                  <div
                    key={idx}
                    className="relative group w-[88px] h-[132px] rounded-2xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface-2)]"
                  >
                    <img src={slot.url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setReplicaRefs((prev) => prev.map((it, i) => (i === idx ? null : it)))
                      }
                      className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <label
                    key={idx}
                    className="upload-slot-box w-[88px] h-[132px] rounded-2xl flex flex-col items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus size={18} className="text-[var(--text-secondary)]" />
                    <span className="text-xs text-[var(--text-muted)]">参考图 {idx + 1}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => void handleUploadReplicaSlot(idx, e.target.files)}
                    />
                  </label>
                )
              )}
            </div>
          </div>

          <p className="text-xs text-[var(--text-muted)] mt-3">
            支持一次性多选最多 5 张参考买家秀图，自动按槽位 1:1 复刻光影构图并附带真实评价文案。
          </p>

          <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <select
              value={replicaRatio}
              onChange={(e) => setReplicaRatio(e.target.value as 'follow' | '3:4' | '1:1')}
              className="h-9 px-3 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none cursor-pointer"
            >
              <option value="follow">比例：跟随原图</option>
              <option value="3:4">比例：3:4</option>
              <option value="1:1">比例：1:1</option>
            </select>

            <button
              type="button"
              disabled={submitting || replicaProduct.length === 0 || filledRefs.length === 0}
              onClick={() => void handleSubmitReplica()}
              className="h-9 px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
              style={{
                backgroundColor:
                  submitting || replicaProduct.length === 0 || filledRefs.length === 0
                    ? 'var(--cta-disabled-bg)'
                    : 'var(--cta-bg)',
                color:
                  submitting || replicaProduct.length === 0 || filledRefs.length === 0
                    ? 'var(--cta-disabled-text)'
                    : 'var(--cta-text)',
              }}
            >
              {submitting && <Loader2 size={14} className="animate-spin" />}
              约 {replicaCost} 点 · 开跑
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
