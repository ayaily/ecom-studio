import React from 'react';
import { Sparkles, MessageSquareHeart, Shirt, GitFork, LayoutGrid, PlaySquare } from 'lucide-react';
import type { CreateTab, PublicAISettings, TaskItem, UploadedImage } from '../types';
import { FreeGenerateTab } from './tabs/FreeGenerateTab';
import { BuyerShowTab } from './tabs/BuyerShowTab';
import { BatchTryonTab } from './tabs/BatchTryonTab';
import { LinkFissionTab } from './tabs/LinkFissionTab';
import { SearchMaterialTab } from './tabs/SearchMaterialTab';
import { VideoGenerateTab } from './tabs/VideoGenerateTab';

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
    id: 'fission',
    label: '链接裂变',
    subtitle: '粘贴商品链接、ID 或图片直链，四步快速裂变高点击率主图',
    icon: <GitFork size={15} />,
  },
  {
    id: 'tryon',
    label: '批量换装',
    subtitle: '多款服饰一键批量试穿，支持背景、姿势与模特组复用',
    icon: <Shirt size={15} />,
  },
  {
    id: 'search-material',
    label: '搜推素材',
    subtitle: '面向搜索流与猜你喜欢的高转化九宫格套图与 AI 种草文案',
    icon: <LayoutGrid size={15} />,
  },
  {
    id: 'video',
    label: '视频生成',
    subtitle: '图生视频、文生视频与店铺链接转模特短视频一键制作',
    icon: <PlaySquare size={15} />,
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
    <div className="w-full max-w-[880px] mx-auto px-4 pt-6 pb-28 md:pb-16">
      <div className="text-center mb-6">
        <h1 className="text-3xl sm:text-[34px] font-bold tracking-tight text-[var(--text-primary)]">
          {current.label}
        </h1>
        <p className="mt-2 text-[13px] text-[var(--text-secondary)]">{current.subtitle}</p>
      </div>

      {/* 6-Tab Segmented Creation Bar matching gaoxing.meifannao.cn */}
      <div className="flex justify-center mb-6">
        <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-2xl studio-card shadow-xs">
          {TAB_META.map((t) => {
            const active = t.id === activeTab;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-[13px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer ${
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
      {activeTab === 'fission' && <LinkFissionTab onSubmitTask={onSubmitTask} onToast={onToast} />}
      {activeTab === 'tryon' && <BatchTryonTab onSubmitTask={onSubmitTask} onToast={onToast} />}
      {activeTab === 'search-material' && <SearchMaterialTab onSubmitTask={onSubmitTask} onToast={onToast} />}
      {activeTab === 'video' && <VideoGenerateTab onSubmitTask={onSubmitTask} onToast={onToast} />}
    </div>
  );
};
