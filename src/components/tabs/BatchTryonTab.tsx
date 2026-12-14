import React, { useEffect, useState } from 'react';
import { ChevronDown, Loader2, Plus, Sparkles, X, Users, Save, Trash2 } from 'lucide-react';
import { api } from '../../api';
import type { ModelGroup, TaskItem, UploadedImage } from '../../types';
import { UploadSlot } from '../UploadSlot';

interface BatchTryonTabProps {
  onSubmitTask: (payload: {
    type: TaskItem['type'];
    title?: string;
    prompt?: string;
    params?: Record<string, unknown>;
    inputFiles?: string[];
  }) => Promise<boolean>;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const BatchTryonTab: React.FC<BatchTryonTabProps> = ({ onSubmitTask, onToast }) => {
  const [productImgs, setProductImgs] = useState<UploadedImage[]>([]);
  const [modelSlots, setModelSlots] = useState<Array<UploadedImage | null>>([null, null, null, null, null]);
  const [aspectRatio, setAspectRatio] = useState<'auto' | '3:4' | '1:1' | '2:3' | '9:16'>('auto');
  const [perModelCount, setPerModelCount] = useState(1);

  // Fine-tune options matching original site (原样 and 微调 split into separate pills)
  const [garmentScope, setGarmentScope] = useState<'整套' | '只换上衣' | '只换下装'>('整套');
  const [modelHead, setModelHead] = useState<'原样' | '换新模特'>('原样');
  const [background, setBackground] = useState<'原样' | '微调' | '纯色影棚' | '居家卧室' | '户外自然'>('原样');
  const [pose, setPose] = useState<'原样' | '微调' | '换站姿' | '侧身回眸'>('原样');
  const [extraNote, setExtraNote] = useState('');

  const [openPopover, setOpenPopover] = useState<'ratio' | 'tweak' | 'groups' | null>(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [modalGroupImgs, setModalGroupImgs] = useState<UploadedImage[]>([]);
  const [groups, setGroups] = useState<ModelGroup[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadGroups = async () => {
    try {
      const res = await api.listModelGroups();
      setGroups(res.groups);
    } catch {
      // ignore if offline
    }
  };

  useEffect(() => {
    void loadGroups();
  }, []);

  const filledModels = modelSlots.filter((m): m is UploadedImage => Boolean(m));
  const totalOutputs = productImgs.length * filledModels.length * perModelCount;
  const costPoints = totalOutputs * 2;

  const isTweaked =
    garmentScope !== '整套' ||
    modelHead !== '原样' ||
    background !== '原样' ||
    pose !== '原样' ||
    extraNote.trim().length > 0;

  const handleUploadModelSlot = async (slotIdx: number, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) return;
    try {
      const uploaded = await api.uploadFiles(valid.slice(0, 5));
      setModelSlots((prev) => {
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
      onToast(err instanceof Error ? err.message : '模特图上传失败', 'error');
    }
  };

  const applyModelGroup = (g: ModelGroup) => {
    const next: Array<UploadedImage | null> = [null, null, null, null, null];
    g.images.slice(0, 5).forEach((url, i) => {
      next[i] = { url, filename: url.split('/').pop() || `model-${i + 1}`, originalName: `${g.name}-${i + 1}` };
    });
    setModelSlots(next);
    setOpenPopover(null);
    onToast(`已加载模特组「${g.name}」（${g.images.length} 位模特）`, 'success');
  };

  const handleSaveGroup = async (customImgs?: UploadedImage[]) => {
    const srcImgs = customImgs && customImgs.length > 0 ? customImgs : filledModels;
    if (!newGroupName.trim()) {
      onToast('请填写新模特组名称', 'error');
      return;
    }
    if (srcImgs.length === 0) {
      onToast('请至少上传 1 位模特图再保存', 'error');
      return;
    }
    try {
      await api.createModelGroup({
        name: newGroupName.trim(),
        description: `自定义 ${srcImgs.length} 位模特`,
        images: srcImgs.map((m) => m.url),
      });
      setNewGroupName('');
      setModalGroupImgs([]);
      await loadGroups();
      onToast('已保存为自定义模特组 ✓', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '保存失败（请先登录）', 'error');
    }
  };

  const handleDeleteGroup = async (id: string) => {
    try {
      await api.deleteModelGroup(id);
      await loadGroups();
      onToast('已删除自定义模特组', 'default');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  const handleSubmit = async () => {
    if (productImgs.length === 0 || filledModels.length === 0) {
      onToast('请上传至少 1 张产品款式图和 1 张模特图（或选择预设模特组）', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitTask({
        type: 'batch_tryon',
        title: `批量换装 · ${productImgs.length}款 × ${filledModels.length}模特 (${totalOutputs}张)`,
        prompt: extraNote.trim(),
        params: {
          productImgs: productImgs.map((p) => p.url),
          modelImgs: filledModels.map((m) => m.url),
          aspectRatio,
          perModelCount,
          tweak: { garmentScope, modelHead, background, pose, extraNote: extraNote.trim() },
        },
        inputFiles: [...productImgs.map((p) => p.url), ...filledModels.map((m) => m.url)],
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="studio-card rounded-[24px] p-5 shadow-sm">
      <div className="flex flex-col md:flex-row gap-4 items-start">
        <UploadSlot
          label="产品款式图"
          subLabel={`可多款 · ${productImgs.length}/4`}
          multiple
          maxCount={4}
          images={productImgs}
          onChange={setProductImgs}
          onError={(m) => onToast(m, 'error')}
        />

        <div className="flex-1 w-full">
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
            {modelSlots.map((slot, idx) =>
              slot ? (
                <div
                  key={idx}
                  className="relative group aspect-[3/4] rounded-2xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface-2)]"
                >
                  <img src={slot.url} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setModelSlots((prev) => prev.map((it, i) => (i === idx ? null : it)))
                    }
                    className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                  <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-[10px] text-white">
                    模特 {idx + 1}
                  </span>
                </div>
              ) : (
                <label
                  key={idx}
                  className="upload-slot-box aspect-[3/4] rounded-2xl flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus size={18} className="text-[var(--text-secondary)]" />
                  <span className="text-xs text-[var(--text-muted)]">模特图</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => void handleUploadModelSlot(idx, e.target.files)}
                  />
                </label>
              )
            )}
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-2.5">
            上传模特图或直接选用下方「模特组」· 每个款都给全部模特换一遍，互不混穿
          </p>
        </div>
      </div>

      {/* Bottom toolbar */}
      <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 relative">
          {/* Ratio & Count Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'ratio' ? null : 'ratio')}
              className="h-9 px-3 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>
                {aspectRatio === 'auto' ? '自动比例' : aspectRatio} · 每人 {perModelCount} 张
              </span>
              <ChevronDown size={13} className="text-[var(--text-muted)]" />
            </button>
            {openPopover === 'ratio' && (
              <div className="studio-popover absolute left-0 top-11 z-30 w-72 rounded-2xl p-4 space-y-4">
                <div>
                  <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">成品比例</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'auto', label: '自动匹配' },
                        { id: '3:4', label: '3:4' },
                        { id: '1:1', label: '1:1' },
                        { id: '2:3', label: '2:3' },
                        { id: '9:16', label: '9:16' },
                      ] as const
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setAspectRatio(r.id)}
                        className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          aspectRatio === r.id
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1.5">
                    <span>每人生成数量</span>
                    <span className="font-semibold text-[var(--text-primary)]">{perModelCount} 张 / 人</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    value={perModelCount}
                    onChange={(e) => setPerModelCount(Number(e.target.value))}
                    className="w-full accent-[var(--accent)] cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Tweak Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'tweak' ? null : 'tweak')}
              className={`h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer border ${
                isTweaked
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                  : 'studio-surface-2 text-[var(--text-primary)]'
              }`}
            >
              <span className="text-[var(--text-muted)]">微调</span>
              <span>{isTweaked ? '已定制' : '原样'}</span>
              <ChevronDown size={13} className="text-[var(--text-muted)]" />
            </button>

            {openPopover === 'tweak' && (
              <div className="studio-popover absolute left-0 top-11 z-30 w-80 rounded-2xl p-4 space-y-3.5">
                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1.5">换哪几件</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['整套', '只换上衣', '只换下装'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setGarmentScope(v)}
                        className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                          garmentScope === v
                            ? 'bg-[var(--accent)] text-white font-medium'
                            : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1.5">模特头</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['原样', '换新模特'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setModelHead(v)}
                        className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                          modelHead === v
                            ? 'bg-[var(--accent)] text-white font-medium'
                            : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1.5">背景</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['原样', '微调', '纯色影棚', '居家卧室', '户外自然'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setBackground(v)}
                        className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                          background === v
                            ? 'bg-[var(--accent)] text-white font-medium'
                            : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-[var(--text-secondary)] mb-1.5">动作</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['原样', '微调', '换站姿', '侧身回眸'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setPose(v)}
                        className={`py-1.5 rounded-lg text-xs cursor-pointer ${
                          pose === v
                            ? 'bg-[var(--accent)] text-white font-medium'
                            : 'bg-[var(--bg-surface-2)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-[var(--text-secondary)] mb-1">
                    <span>补充要求（选填）</span>
                    <span>{extraNote.length}/200</span>
                  </div>
                  <textarea
                    maxLength={200}
                    rows={2}
                    value={extraNote}
                    onChange={(e) => setExtraNote(e.target.value)}
                    placeholder="如：保持自然微笑，加强服装垂坠感"
                    className="w-full rounded-xl p-2 text-xs studio-surface-2 text-[var(--text-primary)] outline-none resize-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="w-full py-2 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold cursor-pointer"
                >
                  完成
                </button>
              </div>
            )}
          </div>

          {/* Model Group Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === 'groups' ? null : 'groups')}
              className="h-9 px-3 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Users size={13} className="text-[var(--text-muted)]" />
              <span>模特组</span>
              <span className="text-[var(--text-secondary)]">选择</span>
              <ChevronDown size={13} className="text-[var(--text-muted)]" />
            </button>

            {openPopover === 'groups' && (
              <div className="studio-popover absolute left-0 top-11 z-30 w-80 rounded-2xl p-3 space-y-2.5">
                <div className="text-xs font-semibold text-[var(--text-primary)] px-1">快速加载模特组</div>
                <div className="max-h-56 overflow-y-auto space-y-1.5">
                  {groups.map((g) => (
                    <div
                      key={g.id}
                      className="p-2 rounded-xl bg-[var(--bg-surface-2)] hover:border-[var(--accent)] border border-transparent transition-colors flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => applyModelGroup(g)}
                        className="flex items-center gap-2.5 text-left flex-1 cursor-pointer min-w-0"
                      >
                        <div className="flex -space-x-2 shrink-0">
                          {g.images.slice(0, 3).map((im, i) => (
                            <img
                              key={i}
                              src={im}
                              alt=""
                              className="w-8 h-10 rounded-lg object-cover border border-[var(--bg-surface)]"
                            />
                          ))}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {g.name}
                            {g.is_preset ? (
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]">
                                预设
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">{g.description}</div>
                        </div>
                      </button>
                      {!g.is_preset && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteGroup(g.id)}
                          className="p-1.5 text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPopover(null);
                      setGroupModalOpen(true);
                    }}
                    className="w-full py-2 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold cursor-pointer"
                  >
                    管理模特组…
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
            <Sparkles size={13} className="text-[var(--accent)]" />
            {totalOutputs > 0 ? `共 ${totalOutputs} 张 · 约 ${costPoints} 点` : '约 0 点'}
          </span>
          <button
            type="button"
            disabled={submitting || totalOutputs === 0}
            onClick={() => void handleSubmit()}
            className="h-9 px-5 rounded-xl text-sm font-semibold cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1.5"
            style={{
              backgroundColor: submitting || totalOutputs === 0 ? 'var(--cta-disabled-bg)' : 'var(--cta-bg)',
              color: submitting || totalOutputs === 0 ? 'var(--cta-disabled-text)' : 'var(--cta-text)',
            }}
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            生成
          </button>
        </div>
      </div>

      {/* 管理模特组 独立大弹窗 */}
      {groupModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setGroupModalOpen(false)}
        >
          <div
            className="studio-card w-full max-w-xl rounded-3xl p-6 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">模特组管理</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">保存常用模特，下次换装一键载入全部槽位</p>
              </div>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setGroupModalOpen(false)}
                className="w-8 h-8 rounded-full studio-surface-2 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-4 rounded-2xl studio-surface-2 space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="新组名，如：常用通勤女模"
                  className="flex-1 h-9 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveGroup(modalGroupImgs)}
                  className="h-9 px-4 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Save size={13} /> ＋ 新建模特组
                </button>
              </div>
              <UploadSlot
                label="模特组图"
                subLabel="最多5张（留空存当前槽位）"
                multiple
                maxCount={5}
                compact
                images={modalGroupImgs}
                onChange={setModalGroupImgs}
                onError={(m) => onToast(m, 'error')}
              />
            </div>

            <div className="space-y-2">
              {groups.map((g) => (
                <div key={g.id} className="p-3 rounded-2xl studio-surface-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex -space-x-2 shrink-0">
                      {g.images.slice(0, 4).map((im, i) => (
                        <img key={i} src={im} alt="" className="w-9 h-11 rounded-lg object-cover border border-[var(--bg-surface)]" />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {g.name}
                        {g.is_preset ? (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]">
                            预设
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">{g.description}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        applyModelGroup(g);
                        setGroupModalOpen(false);
                      }}
                      className="h-8 px-3 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-medium cursor-pointer"
                    >
                      载入
                    </button>
                    {!g.is_preset && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteGroup(g.id)}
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
