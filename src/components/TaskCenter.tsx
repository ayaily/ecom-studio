import React, { useEffect, useState } from 'react';
import {
  Search,
  Plus,
  History,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Trash2,
  Download,
  ExternalLink,
} from 'lucide-react';
import { api } from '../api';
import { MODULE_LABELS } from '../data/showcases';
import type { AssetItem, TaskItem, UserInfo } from '../types';

interface TaskCenterProps {
  user: UserInfo | null;
  onRequireLogin: () => void;
  onNewCreation: () => void;
  onGoHistory: () => void;
  onPreviewAsset: (asset: AssetItem) => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const TaskCenter: React.FC<TaskCenterProps> = ({
  user,
  onRequireLogin,
  onNewCreation,
  onGoHistory,
  onPreviewAsset,
  onToast,
}) => {
  const [statusGroup, setStatusGroup] = useState<'running' | 'pending' | 'finished'>('running');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchTasks = async (silent = false) => {
    if (!user) {
      setTasks([]);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const res = await api.listTasks({ statusGroup, type: typeFilter, q: search });
      setTasks(res.tasks);
    } catch {
      // ignore transient errors
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    void fetchTasks();
  }, [user, statusGroup, typeFilter]);

  // Live polling when viewing running or pending tasks
  useEffect(() => {
    if (!user) return;
    if (statusGroup === 'finished') return;
    const timer = setInterval(() => {
      void fetchTasks(true);
    }, 1500);
    return () => clearInterval(timer);
  }, [user, statusGroup, typeFilter, search]);

  const handleRetry = async (id: string) => {
    try {
      await api.retryTask(id);
      setStatusGroup('running');
      onToast('任务已重新加入队列', 'success');
      void fetchTasks();
    } catch (err) {
      onToast(err instanceof Error ? err.message : '重试失败', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteTask(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      onToast('任务已删除', 'default');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  const emptyLabel =
    statusGroup === 'running'
      ? '暂无进行中的任务'
      : statusGroup === 'pending'
        ? '暂无待处理任务'
        : '暂无已结束任务';

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 pt-6 pb-28 md:pb-16">
      {/* Header matching screenshot step_29_shot_1.png */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">任务</h1>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onGoHistory}
            className="h-9 px-4 rounded-xl studio-card text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <History size={14} /> 创作历史
          </button>
          <button
            type="button"
            onClick={onNewCreation}
            className="h-9 px-4 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> 新建创作
          </button>
        </div>
      </div>

      {/* Status Underline Tabs */}
      <div className="flex items-center gap-6 border-b border-[var(--border-subtle)] mb-5">
        {(
          [
            { id: 'running', label: '进行中' },
            { id: 'pending', label: '待处理' },
            { id: 'finished', label: '已结束' },
          ] as const
        ).map((tab) => {
          const active = statusGroup === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusGroup(tab.id)}
              className={`pb-3 text-sm font-medium relative transition-colors cursor-pointer ${
                active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              {tab.label}
              {active && <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[var(--accent)]" />}
            </button>
          );
        })}
      </div>

      {/* Search & Type Filters */}
      <div className="flex flex-wrap items-center gap-2.5 mb-6">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void fetchTasks();
            }}
            placeholder="搜索任务 ID / 标题 / 提示词"
            className="w-full h-9 pl-9 pr-3 rounded-xl studio-card text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--border-strong)]"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 px-3 rounded-xl studio-card text-xs text-[var(--text-primary)] outline-none cursor-pointer"
        >
          <option value="all">全部类型</option>
          {Object.entries(MODULE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {user && (
          <button
            type="button"
            onClick={() => void fetchTasks()}
            className="h-9 px-3 rounded-xl studio-surface-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            刷新
          </button>
        )}
      </div>

      {/* Content */}
      {!user ? (
        <div className="py-20 text-center space-y-3">
          <p className="text-sm text-[var(--text-muted)]">登录后即可查看与管理您的创作任务队列</p>
          <button
            type="button"
            onClick={onRequireLogin}
            className="h-9 px-5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
          >
            登录 / 体验登录
          </button>
        </div>
      ) : loading && tasks.length === 0 ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="animate-spin text-[var(--text-muted)]" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="py-20 text-center space-y-3">
          <p className="text-sm text-[var(--text-muted)]">{emptyLabel}</p>
          {statusGroup === 'running' && (
            <button
              type="button"
              onClick={() => setStatusGroup('finished')}
              className="text-xs text-[var(--accent)] hover:underline cursor-pointer"
            >
              查看已结束任务 →
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task) => (
            <div key={task.id} className="studio-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-medium">
                      {MODULE_LABELS[task.type] || task.type}
                    </span>
                    <span className="text-sm font-semibold text-[var(--text-primary)] truncate">{task.title}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md studio-surface-2 text-[var(--text-muted)]">
                      {task.provider === 'demo' ? 'Demo 影棚' : task.provider.toUpperCase()} · {task.model}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-3">
                    <span>ID: {task.id}</span>
                    <span>消耗 {task.cost_points} 点</span>
                    <span>{task.created_at}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {task.status === 'running' && (
                    <span className="inline-flex items-center gap-1 text-xs text-amber-400 font-medium">
                      <Loader2 size={13} className="animate-spin" /> 生成中 {task.progress}%
                    </span>
                  )}
                  {task.status === 'pending' && (
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                      <Clock size={13} /> 排队中
                    </span>
                  )}
                  {task.status === 'completed' && (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                      <CheckCircle2 size={13} /> 已完成（{task.assets.length} 张）
                    </span>
                  )}
                  {task.status === 'failed' && (
                    <span className="inline-flex items-center gap-1 text-xs text-red-400 font-medium">
                      <XCircle size={13} /> 失败（已退积分）
                    </span>
                  )}

                  {task.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => void handleRetry(task.id)}
                      className="p-1.5 rounded-lg studio-surface-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      title="重试任务"
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(task.id)}
                    className="p-1.5 rounded-lg studio-surface-2 text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                    title="删除任务"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {(task.status === 'running' || task.status === 'pending') && (
                <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-300"
                    style={{ width: `${Math.max(8, task.progress)}%` }}
                  />
                </div>
              )}

              {task.error_message && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300">
                  {task.error_message}
                </div>
              )}

              {task.assets.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 pt-1">
                  {task.assets.map((asset) => (
                    <div
                      key={asset.id}
                      className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]"
                    >
                      {asset.kind === 'video' ? (
                        <video
                          src={asset.url}
                          muted
                          loop
                          playsInline
                          onClick={() => onPreviewAsset(asset)}
                          onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
                          onMouseLeave={(e) => e.currentTarget.pause()}
                          className="w-full h-full object-cover cursor-pointer"
                        />
                      ) : (
                        <img
                          src={asset.url}
                          alt={asset.caption}
                          onClick={() => onPreviewAsset(asset)}
                          className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => onPreviewAsset(asset)}
                          className="p-1.5 rounded-lg bg-white/20 text-white hover:bg-white/30 cursor-pointer"
                          title="大图预览"
                        >
                          <ExternalLink size={12} />
                        </button>
                        <a
                          href={asset.url}
                          download={`${asset.id}.${asset.kind === 'video' ? 'webm' : 'png'}`}
                          className="p-1.5 rounded-lg bg-white/20 text-white hover:bg-white/30"
                          title="下载"
                        >
                          <Download size={12} />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
