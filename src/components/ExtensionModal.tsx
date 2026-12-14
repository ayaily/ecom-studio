import React, { useState } from 'react';
import { X, Download, Copy, AlertTriangle, ChevronDown, CheckCircle2, RefreshCw } from 'lucide-react';

interface ExtensionModalProps {
  open: boolean;
  connectedVersion: string | null;
  onClose: () => void;
  onCheckConnection: () => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const ExtensionModal: React.FC<ExtensionModalProps> = ({
  open,
  connectedVersion,
  onClose,
  onCheckConnection,
  onToast,
}) => {
  const [troubleshootOpen, setTroubleshootOpen] = useState(false);

  if (!open) return null;

  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const zipUrl = `${base}/downloads/ecom-studio-extension-v1.2.2.zip`;

  const copyChromeUrl = async () => {
    try {
      await navigator.clipboard.writeText('chrome://extensions');
      onToast('已复制 chrome://extensions ✓', 'success');
    } catch {
      onToast('复制失败，请手动输入 chrome://extensions', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="studio-card w-full max-w-[540px] rounded-[26px] p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">安装自动插件扩展</h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              连接 Chrome 扩展后，支持快捷采集店铺商品图 / SKU 与素材一键同步
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            className="w-8 h-8 rounded-full studio-surface-2 flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {connectedVersion ? (
          <div className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex items-center gap-2.5 text-xs text-emerald-300">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>已检测到「灵图素材」Chrome 扩展（v{connectedVersion}）在线连接！</span>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-200/90 leading-relaxed">
            <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-amber-300">装过旧插件？先关掉旧的，只留一个</div>
              <div className="text-[11px] opacity-85 mt-0.5">
                两个同类型扩展同时开启可能会抢任务；请先在扩展程序页关闭旧版本，确认新版可用后再移除旧版。
              </div>
            </div>
          </div>
        )}

        {/* Real Download Button */}
        <a
          href={zipUrl}
          download="ecom-studio-extension-v1.2.2.zip"
          onClick={() => onToast('正在下载「灵图素材」Chrome 扩展 v1.2.2 ✓', 'success')}
          className="w-full h-11 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Download size={16} />
          下载「灵图素材」扩展（v1.2.2）
        </a>

        {/* 3-Step Visual Guide */}
        <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl studio-surface-2 space-y-1">
            <div className="text-[11px] font-bold text-[var(--accent)]">步骤 1</div>
            <div className="font-semibold text-[var(--text-primary)]">下载后解压</div>
            <p className="text-[11px] text-[var(--text-muted)]">把解压后的文件夹放在固定目录，不要删除</p>
          </div>
          <div className="p-3 rounded-2xl studio-surface-2 space-y-1">
            <div className="text-[11px] font-bold text-[var(--accent)]">步骤 2</div>
            <div className="font-semibold text-[var(--text-primary)]">拖入 Chrome 扩展</div>
            <p className="text-[11px] text-[var(--text-muted)]">打开扩展程序并开启右上角「开发者模式」，拖入文件夹</p>
            <button
              type="button"
              onClick={() => void copyChromeUrl()}
              className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[10px] text-[var(--text-primary)] cursor-pointer"
            >
              <Copy size={10} /> 复制 chrome://extensions
            </button>
          </div>
          <div className="p-3 rounded-2xl studio-surface-2 space-y-1">
            <div className="text-[11px] font-bold text-[var(--accent)]">步骤 3</div>
            <div className="font-semibold text-[var(--text-primary)]">回本页刷新</div>
            <p className="text-[11px] text-[var(--text-muted)]">顶部状态栏自动变绿即可开始同步</p>
          </div>
        </div>

        {/* Expandable Troubleshooting */}
        <div className="rounded-2xl studio-surface-2 overflow-hidden">
          <button
            type="button"
            onClick={() => setTroubleshootOpen((v) => !v)}
            className="w-full px-4 py-3 text-xs font-medium text-[var(--text-secondary)] flex items-center justify-between cursor-pointer"
          >
            <span>更新后还是旧版本？点这里彻底更新</span>
            <ChevronDown size={14} className={`transition-transform ${troubleshootOpen ? 'rotate-180' : ''}`} />
          </button>
          {troubleshootOpen && (
            <div className="px-4 pb-3.5 text-[11px] text-[var(--text-muted)] space-y-2 border-t border-[var(--border-subtle)] pt-2.5">
              <p>将新版本 zip 解压并覆盖进原文件夹 → 打开 chrome://extensions 点击该扩展卡片右下角的刷新（↻）图标。</p>
              <button
                type="button"
                onClick={onCheckConnection}
                className="h-8 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={12} /> 文件已更新？点此重新检测连接
              </button>
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold cursor-pointer"
          >
            知道了
          </button>
        </div>
      </div>
    </div>
  );
};
