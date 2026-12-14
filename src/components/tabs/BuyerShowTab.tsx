import React, { useEffect, useState } from 'react';
import { Sparkles, Loader2, Plus, X, ChevronDown, LayoutTemplate, Trash2, Save } from 'lucide-react';
import { api } from '../../api';
import type { BuyerShowTemplate, TaskItem, UploadedImage } from '../../types';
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

  // 1:1 Replica buyer show + templates
  const [replicaProduct, setReplicaProduct] = useState<UploadedImage[]>([]);
  const [replicaRefs, setReplicaRefs] = useState<Array<UploadedImage | null>>([null, null, null, null, null]);
  const [replicaRatio, setReplicaRatio] = useState<'follow' | '3:4' | '1:1'>('follow');
  const [templates, setTemplates] = useState<BuyerShowTemplate[]>([]);
  const [tplPopoverOpen, setTplPopoverOpen] = useState(false);
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [newTplName, setNewTplName] = useState('');
  const [newTplImgs, setNewTplImgs] = useState<UploadedImage[]>([]);

  const loadTemplates = async () => {
    try {
      const res = await api.listBuyerTemplates();
      setTemplates(res.templates);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadTemplates();
  }, []);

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

  const applyTemplate = (tpl: BuyerShowTemplate) => {
    const next: Array<UploadedImage | null> = [null, null, null, null, null];
    tpl.images.slice(0, 5).forEach((url, i) => {
      next[i] = { url, filename: `tpl-${i + 1}`, originalName: `${tpl.name}-${i + 1}` };
    });
    setReplicaRefs(next);
    setTplPopoverOpen(false);
    setTplModalOpen(false);
    onToast(`已载入买家秀模板「${tpl.name}」（${tpl.images.length} 张参考图）`, 'success');
  };

  const handleCreateTemplate = async () => {
    const imgs = newTplImgs.length > 0 ? newTplImgs.map((i) => i.url) : filledRefs.map((r) => r.url);
    if (!newTplName.trim()) {
      onToast('请输入新模板名', 'error');
      return;
    }
    if (imgs.length === 0) {
      onToast('请至少上传 1 张模板参考图（或先在外部槽位上传）', 'error');
      return;
    }
    try {
      await api.createBuyerTemplate({
        name: newTplName.trim(),
        description: `${imgs.length} 张自定义买家秀参考图`,
        images: imgs,
      });
      setNewTplName('');
      setNewTplImgs([]);
      await loadTemplates();
      onToast('买家秀模板已保存 ✓', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '保存失败（请先登录）', 'error');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await api.deleteBuyerTemplate(id);
      await loadTemplates();
      onToast('已删除模板');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '删除失败', 'error');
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
        params: { showMode, productName: productName.trim(), aspectRatio, count },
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
                      showMode === opt.id ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]' : 'text-[var(--text-secondary)]'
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
                    className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                      aspectRatio === r ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]' : 'text-[var(--text-secondary)]'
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
                    className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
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
                  backgroundColor: submitting || productImgs.length === 0 ? 'var(--cta-disabled-bg)' : 'var(--cta-bg)',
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
                      onClick={() => setReplicaRefs((prev) => prev.map((it, i) => (i === idx ? null : it)))}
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
            支持一次性多选最多 5 张参考买家秀图，或从下方「模板」一键载入常用参考图组。
          </p>

          <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 relative">
              <select
                value={replicaRatio}
                onChange={(e) => setReplicaRatio(e.target.value as 'follow' | '3:4' | '1:1')}
                className="h-9 px-3 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none cursor-pointer"
              >
                <option value="follow">比例：跟随原图</option>
                <option value="3:4">比例：3:4</option>
                <option value="1:1">比例：1:1</option>
              </select>

              {/* 模板 选择 ▾ Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setTplPopoverOpen((v) => !v)}
                  className="h-9 px-3 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LayoutTemplate size={13} className="text-[var(--text-muted)]" />
                  <span>模板</span>
                  <span className="text-[var(--text-secondary)]">选择</span>
                  <ChevronDown size={13} className="text-[var(--text-muted)]" />
                </button>
                {tplPopoverOpen && (
                  <div className="studio-popover absolute left-0 top-11 z-30 w-72 rounded-2xl p-2.5 space-y-1.5">
                    {templates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl)}
                        className="w-full p-2 rounded-xl hover:bg-[var(--bg-surface-2)] text-left flex items-center gap-2.5 cursor-pointer"
                      >
                        <div className="flex -space-x-2 shrink-0">
                          {tpl.images.slice(0, 3).map((im, i) => (
                            <img key={i} src={im} alt="" className="w-7 h-9 rounded-md object-cover border border-[var(--bg-surface)]" />
                          ))}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{tpl.name}</div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">{tpl.images.length} 张参考图</div>
                        </div>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setTplPopoverOpen(false);
                        setTplModalOpen(true);
                      }}
                      className="w-full py-2 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold cursor-pointer"
                    >
                      管理买家秀模板…
                    </button>
                  </div>
                )}
              </div>
            </div>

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

      {/* 买家秀模板 独立管理弹窗 */}
      {tplModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTplModalOpen(false)}
        >
          <div
            className="studio-card w-full max-w-xl rounded-3xl p-6 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">买家秀模板</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">把常用买家秀参考图存成模板，下次 1:1 复刻一键载入</p>
              </div>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setTplModalOpen(false)}
                className="w-8 h-8 rounded-full studio-surface-2 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 rounded-2xl studio-surface-2 space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTplName}
                  onChange={(e) => setNewTplName(e.target.value)}
                  placeholder="新模板名，如：常用居家买家秀"
                  className="flex-1 h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleCreateTemplate()}
                  className="h-9 px-4 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Save size={13} /> ＋ 新建模板
                </button>
              </div>
              <UploadSlot
                label="模板参考图"
                subLabel={`最多5张（留空则保存当前槽位）`}
                multiple
                maxCount={5}
                compact
                images={newTplImgs}
                onChange={setNewTplImgs}
                onError={(m) => onToast(m, 'error')}
              />
            </div>

            <div className="space-y-2">
              {templates.map((tpl) => (
                <div key={tpl.id} className="p-3 rounded-2xl studio-surface-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex -space-x-2 shrink-0">
                      {tpl.images.slice(0, 4).map((im, i) => (
                        <img key={i} src={im} alt="" className="w-9 h-11 rounded-lg object-cover border border-[var(--bg-surface)]" />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {tpl.name}
                        {tpl.is_preset ? (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]">
                            预设
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">{tpl.description}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="h-8 px-3 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-medium cursor-pointer"
                    >
                      载入
                    </button>
                    {!tpl.is_preset && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteTemplate(tpl.id)}
                        className="p-1.5 text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
