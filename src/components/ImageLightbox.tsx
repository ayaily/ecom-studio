import React from 'react';
import { X, Download, Copy, ImagePlus } from 'lucide-react';
import { MODULE_LABELS } from '../data/showcases';
import type { AssetItem } from '../types';

interface ImageLightboxProps {
  asset: AssetItem | null;
  onClose: () => void;
  onUseAsReference: (asset: AssetItem) => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  asset,
  onClose,
  onUseAsReference,
  onToast,
}) => {
  if (!asset) return null;

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(asset.prompt || asset.caption);
      onToast('已复制提示词 ✓', 'success');
    } catch {
      onToast('复制失败', 'error');
    }
  };

  const ext = asset.kind === 'video' ? 'webm' : 'png';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="studio-card max-w-4xl w-full max-h-[90vh] rounded-3xl overflow-hidden grid md:grid-cols-[1fr_300px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-black/40 flex items-center justify-center p-4 max-h-[60vh] md:max-h-[86vh] overflow-hidden">
          {asset.kind === 'video' ? (
            <video
              src={asset.url}
              controls
              autoPlay
              loop
              playsInline
              className="max-w-full max-h-full rounded-xl"
            />
          ) : (
            <img src={asset.url} alt={asset.caption} className="max-w-full max-h-full object-contain rounded-xl" />
          )}
        </div>

        <div className="p-5 flex flex-col justify-between gap-4 border-t md:border-t-0 md:border-l border-[var(--border-subtle)] overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold">
                {MODULE_LABELS[asset.module_type] || asset.module_type}
              </span>
              <button
                type="button"
                aria-label="关闭"
                onClick={onClose}
                className="w-8 h-8 rounded-full studio-surface-2 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {asset.caption && (
              <div>
                <div className="text-[11px] text-[var(--text-muted)] mb-1">场景 / 配套文案</div>
                <p className="text-xs leading-relaxed text-[var(--text-primary)] bg-[var(--bg-surface-2)] p-3 rounded-xl">
                  {asset.caption}
                </p>
              </div>
            )}

            <div>
              <div className="text-[11px] text-[var(--text-muted)] mb-1">提示词</div>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)] bg-[var(--bg-surface-2)] p-3 rounded-xl max-h-40 overflow-y-auto">
                {asset.prompt || '无'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl studio-surface-2">
                <div className="text-[10px] text-[var(--text-muted)]">分辨率</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {asset.width} × {asset.height}
                </div>
              </div>
              <div className="p-2.5 rounded-xl studio-surface-2">
                <div className="text-[10px] text-[var(--text-muted)]">画幅比例</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5">{asset.aspect_ratio}</div>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <a
              href={asset.url}
              download={`${asset.id}.${ext}`}
              className="w-full h-9 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Download size={14} /> {asset.kind === 'video' ? '下载视频文件' : '下载高清原图'}
            </a>
            <div className="grid grid-cols-2 gap-2">
              {asset.kind === 'image' ? (
                <button
                  type="button"
                  onClick={() => {
                    onUseAsReference(asset);
                    onClose();
                  }}
                  className="h-9 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ImagePlus size={13} /> 当参考图
                </button>
              ) : (
                <div className="h-9 rounded-xl studio-surface-2 text-xs text-[var(--text-muted)] flex items-center justify-center">
                  WebM 预览
                </div>
              )}
              <button
                type="button"
                onClick={() => void copyPrompt()}
                className="h-9 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Copy size={13} /> 复制提示词
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
