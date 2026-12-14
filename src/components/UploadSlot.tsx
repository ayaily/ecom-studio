import React, { useRef, useState } from 'react';
import { Plus, X, Loader2 } from 'lucide-react';
import { api } from '../api';
import type { UploadedImage } from '../types';

interface UploadSlotProps {
  label: string;
  subLabel?: string;
  multiple?: boolean;
  maxCount?: number;
  images: UploadedImage[];
  onChange: (next: UploadedImage[]) => void;
  onError?: (msg: string) => void;
  compact?: boolean;
  className?: string;
}

export const UploadSlot: React.FC<UploadSlotProps> = ({
  label,
  subLabel,
  multiple = false,
  maxCount = 1,
  images,
  onChange,
  onError,
  compact = false,
  className = '',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const selected = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (selected.length === 0) {
      onError?.('请选择图片文件（PNG / JPG / WEBP）');
      return;
    }

    const remain = multiple ? Math.max(0, maxCount - images.length) : 1;
    const batch = selected.slice(0, remain || 1);

    setUploading(true);
    try {
      const uploaded = await api.uploadFiles(batch);
      if (multiple) {
        onChange([...images, ...uploaded].slice(0, maxCount));
      } else {
        onChange(uploaded.slice(0, 1));
      }
    } catch (err) {
      onError?.(err instanceof Error ? err.message : '图片上传失败');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    void handleFiles(e.dataTransfer.files);
  };

  const removeAt = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx));
  };

  if (!multiple && images.length > 0) {
    const img = images[0];
    return (
      <div
        className={`relative group rounded-2xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface-2)] ${
          compact ? 'w-[88px] h-[112px]' : 'w-[106px] h-[132px]'
        } shrink-0 ${className}`}
      >
        <img src={img.url} alt={img.originalName} className="w-full h-full object-cover" />
        <button
          type="button"
          onClick={() => removeAt(0)}
          title="移除图片"
          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
        >
          <X size={13} />
        </button>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 py-1 text-[10px] text-white/90 truncate">
          {label}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-start gap-2.5 ${className}`}>
      {multiple &&
        images.map((img, idx) => (
          <div
            key={`${img.url}-${idx}`}
            className={`relative group rounded-2xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface-2)] ${
              compact ? 'w-[84px] h-[106px]' : 'w-[96px] h-[120px]'
            } shrink-0`}
          >
            <img src={img.url} alt={img.originalName} className="w-full h-full object-cover" />
            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/65 text-[10px] text-white font-medium">
              图{idx + 1}
            </span>
            <button
              type="button"
              onClick={() => removeAt(idx)}
              title="移除"
              className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <X size={12} />
            </button>
          </div>
        ))}

      {(!multiple || images.length < maxCount) && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          disabled={uploading}
          className={`upload-slot-box rounded-2xl flex flex-col items-center justify-center gap-1 text-center px-2 cursor-pointer shrink-0 ${
            compact ? 'w-[88px] h-[112px]' : 'w-[106px] h-[132px]'
          }`}
        >
          {uploading ? (
            <Loader2 size={20} className="animate-spin text-[var(--accent)]" />
          ) : (
            <Plus size={20} className="text-[var(--text-secondary)]" />
          )}
          <span className="text-xs font-medium text-[var(--text-secondary)] leading-tight">{label}</span>
          {subLabel && <span className="text-[11px] text-[var(--text-muted)] leading-tight">{subLabel}</span>}
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />
    </div>
  );
};
