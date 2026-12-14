import React, { useState } from 'react';
import { Check, Loader2, Sparkles, ArrowLeft, Link2 } from 'lucide-react';
import { api } from '../../api';
import type { TaskItem } from '../../types';

interface LinkFissionTabProps {
  onSubmitTask: (payload: {
    type: TaskItem['type'];
    title?: string;
    prompt?: string;
    params?: Record<string, unknown>;
    inputFiles?: string[];
  }) => Promise<boolean>;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

interface ExtractedItem {
  id: string;
  rawInput: string;
  title: string;
  sourceMode: string;
  images: string[];
}

const STEPS = ['采集素材', '调整图片', '确认版本', '交付素材'];

export const LinkFissionTab: React.FC<LinkFissionTabProps> = ({ onSubmitTask, onToast }) => {
  const [step, setStep] = useState(0);
  const [rawText, setRawText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [items, setItems] = useState<ExtractedItem[]>([]);
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [stylePrompt, setStylePrompt] = useState('重绘柔和高级电商主图场景，主体商品不变，优化光影与构图转化率');
  const [aspectRatio, setAspectRatio] = useState<'3:4' | '1:1'>('3:4');
  const [submitting, setSubmitting] = useState(false);

  const handleExtract = async () => {
    if (!rawText.trim()) {
      onToast('请先粘贴商品链接、商品 ID 或图片直链', 'error');
      return;
    }
    setExtracting(true);
    try {
      const res = await api.extractLinks(rawText);
      setItems(res.items);
      const allImgs = res.items.flatMap((it) => it.images);
      setSelectedUrls(allImgs.slice(0, 6));
      setStep(1);
      onToast(`已解析 ${res.items.length} 条记录，共获取 ${allImgs.length} 张素材`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '链接采集失败', 'error');
    } finally {
      setExtracting(false);
    }
  };

  const toggleImage = (url: string) => {
    setSelectedUrls((prev) => (prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]));
  };

  const handleConfirmGenerate = async () => {
    if (selectedUrls.length === 0) {
      onToast('请至少勾选 1 张待裂变重绘的图片', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const ok = await onSubmitTask({
        type: 'link_fission',
        title: `链接裂变 · ${selectedUrls.length} 张重绘`,
        prompt: stylePrompt.trim(),
        params: {
          selectedImages: selectedUrls,
          aspectRatio,
        },
        inputFiles: selectedUrls,
      });
      if (ok) {
        setStep(3);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="studio-card rounded-[24px] p-5 shadow-sm space-y-5">
      {/* 4-Step Workflow Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Link2 size={16} className="text-[var(--accent)]" />
          采集商品素材
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {STEPS.map((label, idx) => (
            <React.Fragment key={label}>
              <div
                className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
                  idx === step
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : idx < step
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]'
                }`}
              >
                {idx + 1}. {label}
              </div>
              {idx < STEPS.length - 1 && <span className="text-[var(--text-muted)]">→</span>}
            </React.Fragment>
          ))}
        </div>
      </div>

      {step === 0 && (
        <div className="space-y-4">
          <textarea
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={`粘贴商品链接、商品 ID 或图片直链（每行一个，最多支持 20 个）\n例如：\nhttps://item.taobao.com/item.htm?id=7890123456\n7890123457`}
            className="w-full rounded-2xl p-4 studio-surface-2 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--text-muted)]">
              直链图片自动拉取；淘宝/天猫等链接采用通用解析 + Mock 演示素材兜底
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRawText('https://item.taobao.com/item.htm?id=7654321098\n7654321099')}
                className="h-9 px-3.5 rounded-xl studio-surface-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                填入示例链接
              </button>
              <button
                type="button"
                disabled={extracting || !rawText.trim()}
                onClick={() => void handleExtract()}
                className="h-9 px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: extracting || !rawText.trim() ? 'var(--cta-disabled-bg)' : 'var(--cta-bg)',
                  color: extracting || !rawText.trim() ? 'var(--cta-disabled-text)' : 'var(--cta-text)',
                }}
              >
                {extracting && <Loader2 size={14} className="animate-spin" />}
                采集图片
              </button>
            </div>
          </div>
        </div>
      )}

      {step >= 1 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(0)}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowLeft size={14} /> 重新输入链接
            </button>
            <span className="text-xs text-[var(--text-secondary)]">已勾选 {selectedUrls.length} 张用于裂变重绘</span>
          </div>

          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="p-3 rounded-2xl studio-surface-2 space-y-2.5">
                <div className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {item.images.map((url, idx) => {
                    const checked = selectedUrls.includes(url);
                    return (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => toggleImage(url)}
                        className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                          checked ? 'border-[var(--accent)]' : 'border-transparent opacity-65 hover:opacity-100'
                        }`}
                      >
                        <img src={url} alt="" className="w-full h-full object-cover" />
                        {checked && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--accent)] text-white flex items-center justify-center">
                            <Check size={12} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="grid sm:grid-cols-[1fr_auto] gap-3 pt-2">
            <input
              type="text"
              value={stylePrompt}
              onChange={(e) => setStylePrompt(e.target.value)}
              placeholder="裂变重绘风格要求..."
              className="h-10 px-3.5 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
            />
            <div className="flex items-center gap-2">
              {(['3:4', '1:1'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setAspectRatio(r)}
                  className={`h-10 px-3 rounded-xl text-xs font-medium cursor-pointer ${
                    aspectRatio === r
                      ? 'bg-[var(--accent)] text-white'
                      : 'studio-surface-2 text-[var(--text-secondary)]'
                  }`}
                >
                  {r}
                </button>
              ))}
              <button
                type="button"
                disabled={submitting || selectedUrls.length === 0}
                onClick={() => void handleConfirmGenerate()}
                className="h-10 px-5 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={13} />}
                提交裂变（约 {selectedUrls.length * 2} 点）
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
