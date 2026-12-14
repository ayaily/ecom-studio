import React from 'react';
import { Sparkles, MessageSquareHeart, Shirt, GitFork } from 'lucide-react';
import type { CreateTab, PublicAISettings, TaskItem, UploadedImage } from '../types';
import { FreeGenerateTab } from './tabs/FreeGenerateTab';
import { BuyerShowTab } from './tabs/BuyerShowTab';
import { BatchTryonTab } from './tabs/BatchTryonTab';
import { LinkFissionTab } from './tabs/LinkFissionTab';

interface CreateStudioProps {
  activeTab: CreateTab;
  onChangeTab: (tab: CreateTab) => void;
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

const TAB_META: Array<{ id: CreateTab; label: string; subtitle: string; icon: React.ReactNode }> = [
  {
    id: 'generate',
    label: '自由生图',
    subtitle: '选择创作方式，配置素材后开始生成',
    icon: <Sparkles size={15} />,
  },
  {
    id: 'buyer-show',
    label: '买家秀',
    subtitle: '一次生成多视角真实买家秀实拍图集与好评文案',
    icon: <MessageSquareHeart size={15} />,
  },
  {
    id: 'tryon',
    label: '批量换装',
    subtitle: '多款服饰一键批量试穿，支持背景、姿势与模特组复用',
    icon: <Shirt size={15} />,
  },
  {
    id: 'fission',
    label: '链接裂变',
    subtitle: '粘贴链接或图片直链，四步快速裂变高点击率主图',
    icon: <GitFork size={15} />,
  },
];

export const CreateStudio: React.FC<CreateStudioProps> = ({
  activeTab,
  onChangeTab,
  settings,
  pendingReference,
  onConsumePendingReference,
  onSubmitTask,
  onToast,
}) => {
  const current = TAB_META.find((t) => t.id === activeTab) || TAB_META[0];

  return (
    <div className="w-full max-w-[840px] mx-auto px-4 pt-6 pb-28 md:pb-16">
      {/* Centered Hero Heading matching original site */}
      <div className="text-center mb-6">
        <h1 className="text-3xl sm:text-[34px] font-bold tracking-tight text-[var(--text-primary)]">
          {current.label}
        </h1>
        <p className="mt-2 text-[13px] text-[var(--text-secondary)]">{current.subtitle}</p>
      </div>

      {/* Segmented Creation Type Bar */}
      <div className="flex justify-center mb-6">
        <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-2xl studio-card shadow-xs">
          {TAB_META.map((t) => {
            const active = t.id === activeTab;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`px-4 py-2 rounded-xl text-[13px] font-medium inline-flex items-center gap-2 transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--pill-active-bg)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className={active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}>{t.icon}</span>
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Creation Module */}
      {activeTab === 'generate' && (
        <FreeGenerateTab
          settings={settings}
          pendingReference={pendingReference}
          onConsumePendingReference={onConsumePendingReference}
          onSubmitTask={onSubmitTask}
          onToast={onToast}
        />
      )}
      {activeTab === 'buyer-show' && <BuyerShowTab onSubmitTask={onSubmitTask} onToast={onToast} />}
      {activeTab === 'tryon' && <BatchTryonTab onSubmitTask={onSubmitTask} onToast={onToast} />}
      {activeTab === 'fission' && <LinkFissionTab onSubmitTask={onSubmitTask} onToast={onToast} />}
    </div>
  );
};
