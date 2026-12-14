import React, { useEffect, useState } from 'react';
import { Sparkles, ChevronDown, Wand2, Loader2, Check, ImagePlus } from 'lucide-react';
import { api } from '../../api';
import { SHOWCASE_CATEGORIES, SHOWCASE_ITEMS } from '../../data/showcases';
import type { PublicAISettings, ShowcaseItem, TaskItem, UploadedImage } from '../../types';
import { UploadSlot } from '../UploadSlot';

interface FreeGenerateTabProps {
  settings: PublicAISettings | null;
  pendingReference: UploadedImage | null;
  onConsumePendingReference: () => void;
  onSubmitTask: (payload: {
    type: TaskItem['type'];
    title?: string;
    prompt?: string;
    model?: string;
    params?: Record<string, unknown>;
    inputFiles?: string[];
  }) => Promise<boolean>;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

type SubTab = 'free' | 'ctr' | 'resize';

const ASPECT_RATIOS = ['1:1', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9'];

export const FreeGenerateTab: React.FC<FreeGenerateTabProps> = ({
  settings,
  pendingReference,
  onConsumePendingReference,
  onSubmitTask,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('free');

  // SubTab 1: Free Generate
  const [refs, setRefs] = useState<UploadedImage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState('auto');
  const [aspectRatio, setAspectRatio] = useState('3:4');
  const [quality, setQuality] = useState<'1K' | '2K'>('2K');
  const [count, setCount] = useState(1);
  const [openPopover, setOpenPopover] = useState<'model' | 'params' | null>(null);
  const [polishing, setPolishing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('全部');

  // SubTab 2: CTR Replica
  const [viralRefs, setViralRefs] = useState<UploadedImage[]>([]);
  const [productImgs, setProductImgs] = useState<UploadedImage[]>([]);
  const [ctrPrompt, setCtrPrompt] = useState('');
  const [ctrRatio, setCtrRatio] = useState('sync');
  const [ctrQuality, setCtrQuality] = useState<'1K' | '2K'>('2K');
  const [ctrCount, setCtrCount] = useState(1);
  const [ctrKeepText, setCtrKeepText] = useState(false);

  // SubTab 3: Aspect Resize
  const [resizeImgs, setResizeImgs] = useState<UploadedImage[]>([]);
  const [resizeTarget, setResizeTarget] = useState<'3:4' | '1:1'>('3:4');
  const [resizeLayout, setResizeLayout] = useState<'fidelity' | 'smart'>('fidelity');

  useEffect(() => {
    if (pendingReference) {
      setSubTab('free');
      setRefs((prev) => [pendingReference, ...prev.filter((p) => p.url !== pendingReference.url)].slice(0, 4));
      onConsumePendingReference();
    }
  }, [pendingReference, onConsumePendingReference]);

  const modelOptions = [
    {
      id: 'auto',
      label:
        settings?.provider === 'gemini' && settings.hasGeminiKey
          ? `Gemini (${settings.geminiImageModel})`
          : settings?.provider === 'openai' && settings.hasOpenaiKey
            ? `OpenAI (${settings.openaiImageModel})`
            : 'Demo 商业影棚',
      desc: '跟随当前 API 设置自动选择',
    },
    { id: 'gemini-nano-banana-2.1', label: 'Nano Banana 2.1', desc: 'Gemini 高效高质感生图（需 Gemini Key）' },
    { id: 'gemini-nano-banana-3', label: 'Nano Banana 3', desc: 'Gemini 旗舰精控生图（付费 Key）' },
    { id: 'gpt-image-1', label: 'GPT-Image-1', desc: 'OpenAI 兼容接口模型（需 OpenAI Key）' },
    { id: 'demo-studio-v1', label: 'Demo 本地影棚', desc: '免 API Key 立即合成高分商业样图' },
  ];

  const activeModelObj = modelOptions.find((m) => m.id === selectedModel) || modelOptions[0];

  const handleInsertRefTag = () => {
    if (refs.length === 0) {
      onToast('先上传图片，再 @ 引用', 'default');
      return;
    }
    setPrompt((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@参考图1 `);
  };

  const handlePolish = async () => {
    setPolishing(true);
    try {
      const res = await api.polishPrompt(prompt, '电商自由生图主图');
      setPrompt(res.polished);
      onToast(`提示词润色完成（${res.providerUsed === 'demo' ? '本地商业导演规则' : res.providerUsed}）`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '润色失败', 'error');
    } finally {
      setPolishing(false);
    }
  };

  const handleUseShowcasePrompt = (item: ShowcaseItem) => {
    setSubTab('free');
    setPrompt(item.prompt);
    onToast(`已填入「${item.title}」提示词 ✓`, 'success');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUseShowcaseRef = async (item: ShowcaseItem) => {
    try {
      const res = await api.importShowcase(item.image, item.title);
      setSubTab('free');
      setRefs((prev) => [...prev, res.file].slice(0, 4));
      onToast(`已将「${item.title}」设为参考图 ✓`, 'success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      onToast(err instanceof Error ? err.message : '导入参考图失败', 'error');
    }
  };

  const handleSubmitFree = async () => {
    if (!prompt.trim() && refs.length === 0) return;
    setSubmitting(true);
    try {
      await onSubmitTask({
        type: 'free_generate',
        prompt: prompt.trim() || '依据参考图生成高级商业电商主图',
        model: selectedModel === 'auto' ? undefined : selectedModel,
        params: { aspectRatio, quality, count },
        inputFiles: refs.map((r) => r.url),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCtr = async () => {
    if (viralRefs.length === 0 || productImgs.length === 0) {
      onToast('请同时上传「爆款参考图」和「我的商品图」', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitTask({
        type: 'ctr_replica',
        prompt: ctrPrompt.trim(),
        model: selectedModel === 'auto' ? undefined : selectedModel,
        params: {
          viralRefs: viralRefs.map((v) => v.url),
          productImgs: productImgs.map((p) => p.url),
          aspectRatio: ctrRatio,
          quality: ctrQuality,
          countPerViral: ctrCount,
          keepText: ctrKeepText,
        },
        inputFiles: [...productImgs.map((p) => p.url), ...viralRefs.map((v) => v.url)],
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitResize = async () => {
    if (resizeImgs.length === 0) {
      onToast('请至少上传 1 张需要改比例的商品主图', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitTask({
        type: 'aspect_resize',
        title: `主图改比例 · ${resizeImgs.length}张 → ${resizeTarget}`,
        params: { targetRatio: resizeTarget, layoutMode: resizeLayout },
        inputFiles: resizeImgs.map((r) => r.url),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCases =
    selectedCategory === '全部'
      ? SHOWCASE_ITEMS
      : SHOWCASE_ITEMS.filter((c) => c.category === selectedCategory);

  const freeCost = count * 2;
  const ctrCost = Math.max(1, viralRefs.length) * ctrCount * 2;
  const resizeCost = resizeImgs.length;

  return (
    <div className="space-y-10">
      {/* Main Composer Card */}
      <div className="studio-card rounded-[24px] p-5 shadow-sm relative">
        {/* Inner Sub-tabs */}
        <div className="flex flex-wrap items-center gap-1.5 mb-4">
          {[
            { id: 'free' as const, label: '自由创作', dot: false },
            { id: 'ctr' as const, label: '高点击率复刻', dot: true },
            { id: 'resize' as const, label: '主图改比例', dot: true },
          ].map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSubTab(t.id);
                  setOpenPopover(null);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--pill-active-bg)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
                {t.dot && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />}
              </button>
            );
          })}
        </div>

        {/* SUBTAB 1: 自由创作 */}
        {subTab === 'free' && (
          <div>
            <div className="flex flex-col sm:flex-row gap-4">
              <UploadSlot
                label="参考图"
                subLabel="选填"
                multiple
                maxCount={4}
                images={refs}
                onChange={setRefs}
                onError={(m) => onToast(m, 'error')}
              />
              <div className="flex-1 flex flex-col min-h-[132px]">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="描述你想要的图（如：极简奶油白影棚背景，羊绒大衣正面半身商业主图，自然柔和侧光）"
                  className="w-full flex-1 bg-transparent resize-none outline-none text-[15px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  rows={4}
                />
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => void handlePolish()}
                    disabled={polishing}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
                  >
                    {polishing ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
                    AI 润色提示词
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 relative">
                {/* Model Selector */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenPopover(openPopover === 'model' ? null : 'model')}
                    className="h-9 px-3 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:border-[var(--border-strong)] cursor-pointer"
                  >
                    <span className="text-[var(--text-muted)]">模型</span>
                    <span>{activeModelObj.label}</span>
                    <ChevronDown size={13} className="text-[var(--text-muted)]" />
                  </button>
                  {openPopover === 'model' && (
                    <div className="studio-popover absolute left-0 top-11 z-30 w-72 rounded-2xl p-2 space-y-1">
                      {modelOptions.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedModel(m.id);
                            setOpenPopover(null);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                            selectedModel === m.id
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              : 'hover:bg-[var(--bg-surface-2)] text-[var(--text-primary)]'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold">{m.label}</div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{m.desc}</div>
                          </div>
                          {selectedModel === m.id && <Check size={14} className="mt-0.5 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Params Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenPopover(openPopover === 'params' ? null : 'params')}
                    className="h-9 px-3 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:border-[var(--border-strong)] cursor-pointer"
                  >
                    <span>
                      {aspectRatio} · {quality} · {count} 张
                    </span>
                    <ChevronDown size={13} className="text-[var(--text-muted)]" />
                  </button>
                  {openPopover === 'params' && (
                    <div className="studio-popover absolute left-0 top-11 z-30 w-80 rounded-2xl p-4 space-y-4">
                      <div>
                        <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">画幅比例</div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {ASPECT_RATIOS.map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setAspectRatio(r)}
                              className={`py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                aspectRatio === r
                                  ? 'bg-[var(--accent)] text-white'
                                  : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">输出画质</div>
                        <div className="grid grid-cols-2 gap-2">
                          {(['1K', '2K'] as const).map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => setQuality(q)}
                              className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                                quality === q
                                  ? 'bg-[var(--accent)] text-white'
                                  : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {q} {q === '2K' ? '高清推荐' : '极速'}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-2">
                          <span>生成数量</span>
                          <span className="font-semibold text-[var(--text-primary)]">{count} 张</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={4}
                          value={count}
                          onChange={(e) => setCount(Number(e.target.value))}
                          className="w-full accent-[var(--accent)] cursor-pointer"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* @ Reference */}
                <button
                  type="button"
                  onClick={handleInsertRefTag}
                  className="h-9 px-3 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  @ 参考图
                </button>
              </div>

              <div className="flex items-center gap-3 ml-auto">
                <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                  <Sparkles size={13} className="text-[var(--accent)]" />
                  <span>约 基础 {freeCost} 点</span>
                </div>
                <button
                  type="button"
                  disabled={submitting || (!prompt.trim() && refs.length === 0)}
                  onClick={() => void handleSubmitFree()}
                  className="h-9 px-5 rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor:
                      submitting || (!prompt.trim() && refs.length === 0)
                        ? 'var(--cta-disabled-bg)'
                        : 'var(--cta-bg)',
                    color:
                      submitting || (!prompt.trim() && refs.length === 0)
                        ? 'var(--cta-disabled-text)'
                        : 'var(--cta-text)',
                  }}
                >
                  {submitting && <Loader2 size={14} className="animate-spin" />}
                  生成
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 2: 高点击率复刻 */}
        {subTab === 'ctr' && (
          <div>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex gap-3">
                <UploadSlot
                  label="爆款参考图"
                  subLabel="借构图·光线"
                  multiple
                  maxCount={3}
                  images={viralRefs}
                  onChange={setViralRefs}
                  onError={(m) => onToast(m, 'error')}
                />
                <UploadSlot
                  label="我的商品图"
                  subLabel="主角·款式不变"
                  multiple
                  maxCount={3}
                  images={productImgs}
                  onChange={setProductImgs}
                  onError={(m) => onToast(m, 'error')}
                />
              </div>
              <textarea
                value={ctrPrompt}
                onChange={(e) => setCtrPrompt(e.target.value)}
                placeholder="补充要求（选填）：如 背景改浅米色、模特换亚洲面孔、加强阳光氛围..."
                className="flex-1 min-h-[120px] bg-transparent resize-none outline-none text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={ctrRatio}
                  onChange={(e) => setCtrRatio(e.target.value)}
                  className="h-9 px-3 rounded-xl studio-surface-2 text-[var(--text-primary)] outline-none cursor-pointer"
                >
                  <option value="sync">比例：同步参考图</option>
                  <option value="3:4">比例：3:4</option>
                  <option value="1:1">比例：1:1</option>
                  <option value="4:3">比例：4:3</option>
                </select>
                <select
                  value={ctrQuality}
                  onChange={(e) => setCtrQuality(e.target.value as '1K' | '2K')}
                  className="h-9 px-3 rounded-xl studio-surface-2 text-[var(--text-primary)] outline-none cursor-pointer"
                >
                  <option value="2K">画质：2K</option>
                  <option value="1K">画质：1K</option>
                </select>
                <select
                  value={ctrCount}
                  onChange={(e) => setCtrCount(Number(e.target.value))}
                  className="h-9 px-3 rounded-xl studio-surface-2 text-[var(--text-primary)] outline-none cursor-pointer"
                >
                  <option value={1}>每张爆款：1 张</option>
                  <option value={2}>每张爆款：2 张</option>
                  <option value={3}>每张爆款：3 张</option>
                </select>
                <button
                  type="button"
                  onClick={() => setCtrKeepText((v) => !v)}
                  className={`h-9 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                    ctrKeepText
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                      : 'studio-surface-2 text-[var(--text-secondary)]'
                  }`}
                >
                  文字：{ctrKeepText ? '保留排版区' : '不保留'}
                </button>
              </div>

              <div className="flex items-center gap-3 ml-auto">
                <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                  <Sparkles size={13} className="text-[var(--accent)]" />约 {ctrCost} 点
                </span>
                <button
                  type="button"
                  disabled={submitting || viralRefs.length === 0 || productImgs.length === 0}
                  onClick={() => void handleSubmitCtr()}
                  className="h-9 px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor:
                      submitting || viralRefs.length === 0 || productImgs.length === 0
                        ? 'var(--cta-disabled-bg)'
                        : 'var(--cta-bg)',
                    color:
                      submitting || viralRefs.length === 0 || productImgs.length === 0
                        ? 'var(--cta-disabled-text)'
                        : 'var(--cta-text)',
                  }}
                >
                  {submitting && <Loader2 size={14} className="animate-spin" />}
                  生成
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 3: 主图改比例 */}
        {subTab === 'resize' && (
          <div className="space-y-4">
            <UploadSlot
              label="批量传图"
              subLabel={`必填 · ${resizeImgs.length}/20`}
              multiple
              maxCount={20}
              images={resizeImgs}
              onChange={setResizeImgs}
              onError={(m) => onToast(m, 'error')}
            />
            <p className="text-xs text-[var(--text-muted)]">
              支持批量上传商品主图，本地后端使用高画质引擎无损扩边/智能留白，精准输出 1440×1920（3:4）或 1440×1440（1:1）电商标准主图。
            </p>
            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl studio-surface-2">
                  <span className="px-2 text-[var(--text-muted)]">改成</span>
                  {(['3:4', '1:1'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setResizeTarget(r)}
                      className={`px-3 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                        resizeTarget === r
                          ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {r} {r === '3:4' ? '(1440×1920)' : '(1440×1440)'}
                    </button>
                  ))}
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-xl studio-surface-2">
                  {(
                    [
                      { id: 'fidelity', label: '原图保真' },
                      { id: 'smart', label: '智能排版' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setResizeLayout(m.id)}
                      className={`px-3 py-1 rounded-lg font-medium cursor-pointer transition-colors ${
                        resizeLayout === m.id
                          ? 'bg-[var(--cta-bg)] text-[var(--cta-text)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 ml-auto">
                <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                  <Sparkles size={13} className="text-[var(--accent)]" />约 {resizeCost} 点
                </span>
                <button
                  type="button"
                  disabled={submitting || resizeImgs.length === 0}
                  onClick={() => void handleSubmitResize()}
                  className="h-9 px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                  style={{
                    backgroundColor:
                      submitting || resizeImgs.length === 0 ? 'var(--cta-disabled-bg)' : 'var(--cta-bg)',
                    color: submitting || resizeImgs.length === 0 ? 'var(--cta-disabled-text)' : 'var(--cta-text)',
                  }}
                >
                  {submitting && <Loader2 size={14} className="animate-spin" />}
                  开始转换
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 案例 Inspiration Gallery (shown on Free Generate) */}
      {subTab === 'free' && (
        <section className="space-y-5">
          <div className="text-center">
            <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">案例</h2>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {SHOWCASE_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--bg-surface-3)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {filteredCases.map((item) => (
              <div
                key={item.id}
                className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {/* Hover overlay actions matching original site */}
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-between p-3">
                  <div className="text-xs text-white/85 line-clamp-3 leading-relaxed">{item.prompt}</div>
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleUseShowcasePrompt(item)}
                      className="w-full py-2 rounded-xl bg-white text-zinc-900 text-xs font-semibold hover:bg-zinc-100 transition-colors cursor-pointer"
                    >
                      填入提示词
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUseShowcaseRef(item)}
                      className="w-full py-2 rounded-xl bg-white/18 text-white border border-white/25 backdrop-blur-sm text-xs font-medium hover:bg-white/28 transition-colors cursor-pointer inline-flex items-center justify-center gap-1"
                    >
                      <ImagePlus size={13} />
                      当参考图
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
