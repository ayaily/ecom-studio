import React, { useState } from 'react';
import { Sparkles, Loader2, Wand2, ChevronDown, Film, UserRound } from 'lucide-react';
import { api } from '../../api';
import type { TaskItem, UploadedImage } from '../../types';
import { UploadSlot } from '../UploadSlot';

interface VideoGenerateTabProps {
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

export const VideoGenerateTab: React.FC<VideoGenerateTabProps> = ({ onSubmitTask, onToast }) => {
  const [subTab, setSubTab] = useState<'image2video' | 'shop'>('image2video');
  const [refImgs, setRefImgs] = useState<UploadedImage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [shopLinks, setShopLinks] = useState('');
  const [videoModel, setVideoModel] = useState<'muse-video' | 'gemini-omni-1.2-flash'>('muse-video');
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9'>('9:16');
  const [duration, setDuration] = useState<5 | 10>(10);
  const [removeTextShop, setRemoveTextShop] = useState(true);
  const [removeTextImg, setRemoveTextImg] = useState(false);

  const [openParams, setOpenParams] = useState(false);
  const [t2vOpen, setT2vOpen] = useState(false);
  const [t2vPrompt, setT2vPrompt] = useState('');
  const [polishing, setPolishing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const shopLinkLines = shopLinks
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 10);

  const handlePolish = async () => {
    setPolishing(true);
    try {
      const res = await api.polishPrompt(prompt, '电商商品短视频运镜与动作描述');
      setPrompt(res.polished);
      onToast('视频运镜提示词润色完成 ✓', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '润色失败', 'error');
    } finally {
      setPolishing(false);
    }
  };

  const handleSubmitImgVideo = async () => {
    if (refImgs.length === 0 && !prompt.trim()) {
      onToast('请上传参考图或填写动作描述', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitTask({
        type: 'video_gen',
        title: `图生视频 · ${aspectRatio} · ${duration}秒`,
        prompt: prompt.trim() || '镜头缓慢推进展示商品细节质感，高级柔和光影微动',
        model: videoModel,
        params: {
          mode: 'image2video',
          aspectRatio,
          duration,
          resolution: '720p',
          removeText: removeTextImg,
          count: 1,
        },
        inputFiles: refImgs.map((r) => r.url),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitShopVideo = async (toModel = false) => {
    if (shopLinkLines.length === 0) {
      onToast('请先粘贴商品链接或 ID', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const extracted = await api.extractLinks(shopLinkLines.join('\n'));
      const imgs = extracted.items.map((it) => it.images[0]).filter(Boolean);
      await onSubmitTask({
        type: 'video_gen',
        title: `${toModel ? '转模特短视频' : '店铺链接视频'} · ${shopLinkLines.length}条`,
        prompt: toModel
          ? '将平铺商品自动转为真人模特上身动态展示视频，自然转身展示版型与质感'
          : '根据商品主图生成 720p 电商高转化短视频，展示核心卖点与材质光影',
        model: videoModel,
        params: {
          mode: toModel ? 'shop_to_model' : 'shop',
          aspectRatio,
          duration,
          resolution: '720p',
          removeText: removeTextShop,
          count: Math.min(shopLinkLines.length, 3),
        },
        inputFiles: imgs,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitT2V = async () => {
    if (!t2vPrompt.trim()) {
      onToast('请先输入文生视频描述', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitTask({
        type: 'video_gen',
        title: `文生视频 · ${t2vPrompt.trim().slice(0, 18)}`,
        prompt: t2vPrompt.trim(),
        model: videoModel,
        params: {
          mode: 'text2video',
          aspectRatio,
          duration,
          resolution: '720p',
          removeText: true,
          count: 1,
        },
        inputFiles: [],
      });
      setT2vOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const activeRemoveText = subTab === 'shop' ? removeTextShop : removeTextImg;

  return (
    <div className="studio-card rounded-[24px] p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'image2video' as const, label: '图生视频' },
            { id: 'shop' as const, label: '店铺链接' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
                subTab === t.id
                  ? 'bg-[var(--pill-active-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 文生视频 折叠入口 */}
        <button
          type="button"
          onClick={() => setT2vOpen((v) => !v)}
          className={`h-8 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
            t2vOpen
              ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
              : 'studio-surface-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Film size={13} />
          文生视频
          <ChevronDown size={12} className={`transition-transform ${t2vOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Inline Text-to-Video Panel */}
      {t2vOpen && (
        <div className="p-3.5 rounded-2xl studio-surface-2 space-y-2.5">
          <div className="text-xs font-semibold text-[var(--text-primary)]">文生视频（无需上传图片）</div>
          <textarea
            rows={2}
            value={t2vPrompt}
            onChange={(e) => setT2vPrompt(e.target.value)}
            placeholder="描述视频内容，如：丝绸连衣裙在柔和微风中轻轻摆动，阳光透过落地窗洒在裙摆上，慢镜头特写..."
            className="w-full rounded-xl p-2.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] outline-none resize-none"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={submitting || !t2vPrompt.trim()}
              onClick={() => void handleSubmitT2V()}
              className="h-8 px-4 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              提交文生视频（28 点）
            </button>
          </div>
        </div>
      )}

      {subTab === 'image2video' ? (
        <div className="flex flex-col sm:flex-row gap-4">
          <UploadSlot
            label="参考图"
            subLabel="可多选"
            multiple
            maxCount={4}
            images={refImgs}
            onChange={setRefImgs}
            onError={(m) => onToast(m, 'error')}
          />
          <div className="flex-1 flex flex-col min-h-[132px]">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="描述这条视频的动作 / 运镜，写大白话就行（如：模特自然微笑微微转身展示服装背面，镜头缓慢拉近细节）"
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
      ) : (
        <div className="space-y-3">
          <textarea
            rows={4}
            value={shopLinks}
            onChange={(e) => setShopLinks(e.target.value)}
            placeholder={`粘贴商品链接或 ID，一行一个\n例如：https://item.taobao.com/item.htm?id=8901234567`}
            className="w-full rounded-2xl p-4 studio-surface-2 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none resize-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShopLinks('https://item.taobao.com/item.htm?id=8901234567')}
              className="h-8 px-3 rounded-xl studio-surface-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              填入示例链接
            </button>
          </div>
        </div>
      )}

      {/* Shared Bottom Bar */}
      <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs relative">
          <select
            value={videoModel}
            onChange={(e) => setVideoModel(e.target.value as 'muse-video' | 'gemini-omni-1.2-flash')}
            className="h-9 px-3 rounded-xl studio-surface-2 text-[var(--text-primary)] outline-none cursor-pointer"
          >
            <option value="muse-video">视频模型：muse-video</option>
            <option value="gemini-omni-1.2-flash">视频模型：Gemini Omni 1.2 Flash</option>
          </select>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenParams((v) => !v)}
              className="h-9 px-3 rounded-xl studio-surface-2 text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>720p · {aspectRatio} · {duration} 秒</span>
              <ChevronDown size={13} className="text-[var(--text-muted)]" />
            </button>
            {openParams && (
              <div className="studio-popover absolute left-0 top-11 z-30 w-64 rounded-2xl p-4 space-y-3">
                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1.5">清晰度</div>
                  <div className="py-1.5 px-3 rounded-lg bg-[var(--accent)] text-white text-xs font-medium inline-block">
                    720p 高清
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1.5">视频比例</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['9:16', '16:9'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setAspectRatio(r)}
                        className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                          aspectRatio === r ? 'bg-[var(--accent)] text-white font-medium' : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {r} {r === '9:16' ? '竖屏' : '横屏'}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1.5">视频时长</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([5, 10] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDuration(d)}
                        className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                          duration === d ? 'bg-[var(--accent)] text-white font-medium' : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {d} 秒
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <label className="h-9 px-3 rounded-xl studio-surface-2 inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={activeRemoveText}
              onChange={(e) => (subTab === 'shop' ? setRemoveTextShop(e.target.checked) : setRemoveTextImg(e.target.checked))}
              className="accent-[var(--accent)]"
            />
            <span className="text-[var(--text-primary)]">去文案</span>
            <span className="text-[10px] text-emerald-400">免费</span>
          </label>
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
            <Sparkles size={13} className="text-[var(--accent)]" />
            28 点/条
          </span>

          {subTab === 'shop' && (
            <button
              type="button"
              disabled={submitting || shopLinkLines.length === 0}
              onClick={() => void handleSubmitShopVideo(true)}
              className="h-9 px-3.5 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
            >
              <UserRound size={13} /> 转模特
            </button>
          )}

          <button
            type="button"
            disabled={
              submitting ||
              (subTab === 'image2video' ? refImgs.length === 0 && !prompt.trim() : shopLinkLines.length === 0)
            }
            onClick={() => void (subTab === 'image2video' ? handleSubmitImgVideo() : handleSubmitShopVideo(false))}
            className="h-9 px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
            style={{
              backgroundColor:
                submitting ||
                (subTab === 'image2video' ? refImgs.length === 0 && !prompt.trim() : shopLinkLines.length === 0)
                  ? 'var(--cta-disabled-bg)'
                  : 'var(--cta-bg)',
              color:
                submitting ||
                (subTab === 'image2video' ? refImgs.length === 0 && !prompt.trim() : shopLinkLines.length === 0)
                  ? 'var(--cta-disabled-text)'
                  : 'var(--cta-text)',
            }}
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            生成视频
          </button>
        </div>
      </div>
    </div>
  );
};
