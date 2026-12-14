import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Loader2, Cpu, Sparkles, KeyRound, PlugZap, Save } from 'lucide-react';
import { api } from '../api';
import type { PublicAISettings } from '../types';

interface SettingsViewProps {
  settings: PublicAISettings | null;
  onUpdated: (next: PublicAISettings) => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, onUpdated, onToast }) => {
  const [provider, setProvider] = useState<'demo' | 'gemini' | 'openai'>(settings?.provider || 'demo');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [geminiImageModel, setGeminiImageModel] = useState(settings?.geminiImageModel || 'gemini-nano-banana-2.1');
  const [geminiTextModel, setGeminiTextModel] = useState(settings?.geminiTextModel || 'gemini-4-hydrogen');
  const [openaiApiKey, setOpenaiApiKey] = useState('');
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState(settings?.openaiBaseUrl || 'https://api.openai.com/v1');
  const [openaiImageModel, setOpenaiImageModel] = useState(settings?.openaiImageModel || 'gpt-image-1');
  const [openaiTextModel, setOpenaiTextModel] = useState(settings?.openaiTextModel || 'gpt-4o-mini');

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!settings) return;
    setProvider(settings.provider);
    setGeminiImageModel(settings.geminiImageModel);
    setGeminiTextModel(settings.geminiTextModel);
    setOpenaiBaseUrl(settings.openaiBaseUrl);
    setOpenaiImageModel(settings.openaiImageModel);
    setOpenaiTextModel(settings.openaiTextModel);
  }, [settings]);

  const buildPayload = () => {
    const payload: Record<string, string> = {
      provider,
      geminiImageModel,
      geminiTextModel,
      openaiBaseUrl,
      openaiImageModel,
      openaiTextModel,
    };
    if (geminiApiKey.trim()) payload.geminiApiKey = geminiApiKey.trim();
    if (openaiApiKey.trim()) payload.openaiApiKey = openaiApiKey.trim();
    return payload;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.updateSettings(buildPayload());
      onUpdated(res.settings);
      setGeminiApiKey('');
      setOpenaiApiKey('');
      onToast('AI 引擎配置已保存 ✓', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testSettings(buildPayload());
      setTestResult(res);
    } catch (err) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : '测试失败' });
    } finally {
      setTesting(false);
    }
  };

  const providers: Array<{
    id: 'demo' | 'gemini' | 'openai';
    title: string;
    badge: string;
    desc: string;
  }> = [
    {
      id: 'demo',
      title: 'Demo 本地商业影棚',
      badge: '免 Key 开箱即用',
      desc: '无需外部 API Key，使用本地 Sharp 图像合成引擎走通全部生图、改比例、买家秀九宫格与批量换装任务流。',
    },
    {
      id: 'gemini',
      title: 'Google Gemini API',
      badge: '官方 SDK 推荐',
      desc: '接入 Nano Banana 2.1 / Nano Banana 3 多图参考生图 + Gemini 4 Hydrogen 文案润色，支持参考图融合与精准换装。',
    },
    {
      id: 'openai',
      title: 'OpenAI 兼容接口 / 中转站',
      badge: '灵活扩展',
      desc: '支持 OpenAI 官方、DeepSeek 或任意 OneAPI / NewAPI 中转站，自由配置 Base URL、生图模型与润色模型。',
    },
  ];

  return (
    <div className="w-full max-w-[820px] mx-auto px-4 pt-6 pb-28 md:pb-16 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">AI 模型与接口设置</h1>
        <p className="text-xs text-[var(--text-secondary)] mt-1.5">
          配置保存在本地 SQLite 数据库中（也可在项目根目录 <code className="px-1.5 py-0.5 rounded studio-surface-2">.env</code> 预置）。未填 Key 时自动回退为 Demo 本地模式。
        </p>
      </div>

      {/* Provider Selector Cards */}
      <div className="grid sm:grid-cols-3 gap-3">
        {providers.map((p) => {
          const active = provider === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setProvider(p.id);
                setTestResult(null);
              }}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                active
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                  : 'studio-card hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--text-primary)]">{p.title}</span>
                  {active && <CheckCircle2 size={16} className="text-[var(--accent)] shrink-0" />}
                </div>
                <span className="inline-block text-[10px] px-2 py-0.5 rounded-full studio-surface-2 text-[var(--text-secondary)]">
                  {p.badge}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{p.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Provider Detail Form */}
      <div className="studio-card rounded-[24px] p-5 space-y-4">
        {provider === 'demo' && (
          <div className="flex items-start gap-3 p-3.5 rounded-2xl studio-surface-2">
            <Sparkles size={18} className="text-[var(--accent)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-[var(--text-primary)]">当前已启用 Demo 演示引擎</div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                所有创作模块均可直接体验真实异步任务队列、进度条、积分扣减、主图无损改比例（1440×1920 / 1440×1440）及本地影棚合成图输出。随时可切到 Gemini 或 OpenAI 兼容接口接入真实大模型。
              </p>
            </div>
          </div>
        )}

        {provider === 'gemini' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <KeyRound size={15} className="text-[var(--accent)]" /> Google Gemini 配置
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-[var(--text-secondary)] flex items-center justify-between">
                <span>Gemini API Key</span>
                {settings?.hasGeminiKey && (
                  <span className="text-emerald-400">已配置：{settings.geminiApiKeyMasked}（留空则保持不变）</span>
                )}
              </label>
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder={settings?.hasGeminiKey ? '留空保持当前 Key，或输入新 Key 覆盖' : 'AIzaSy...'}
                className="w-full h-10 px-3.5 rounded-xl studio-surface-2 text-sm text-[var(--text-primary)] outline-none"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-secondary)]">生图模型（Interactions API）</label>
                <select
                  value={geminiImageModel}
                  onChange={(e) => setGeminiImageModel(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
                >
                  <option value="gemini-nano-banana-2.1">gemini-nano-banana-2.1（推荐高性价比）</option>
                  <option value="gemini-nano-banana-3">gemini-nano-banana-3（旗舰高精度 · 付费 Key）</option>
                  <option value="gemini-3-pro-image">gemini-3-pro-image（Nano Banana Pro）</option>
                  <option value="gemini-3.1-flash-lite-image">gemini-3.1-flash-lite-image（极速）</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-secondary)]">提示词润色模型</label>
                <select
                  value={geminiTextModel}
                  onChange={(e) => setGeminiTextModel(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
                >
                  <option value="gemini-4-hydrogen">gemini-4-hydrogen（推荐均衡）</option>
                  <option value="gemini-4-neon">gemini-4-neon（高智商极速）</option>
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite（超低成本）</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {provider === 'openai' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Cpu size={15} className="text-[var(--accent)]" /> OpenAI 兼容接口配置
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-secondary)]">Base URL</label>
                <input
                  type="text"
                  value={openaiBaseUrl}
                  onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                  placeholder="https://api.openai.com/v1"
                  className="w-full h-10 px-3.5 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-secondary)] flex justify-between">
                  <span>API Key</span>
                  {settings?.hasOpenaiKey && <span className="text-emerald-400">已配置</span>}
                </label>
                <input
                  type="password"
                  value={openaiApiKey}
                  onChange={(e) => setOpenaiApiKey(e.target.value)}
                  placeholder={settings?.hasOpenaiKey ? '留空保持不变' : 'sk-...'}
                  className="w-full h-10 px-3.5 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-secondary)]">生图模型名</label>
                <input
                  type="text"
                  value={openaiImageModel}
                  onChange={(e) => setOpenaiImageModel(e.target.value)}
                  placeholder="gpt-image-1 / dall-e-3 / flux"
                  className="w-full h-10 px-3.5 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-secondary)]">文案润色模型名（支持 DeepSeek）</label>
                <input
                  type="text"
                  value={openaiTextModel}
                  onChange={(e) => setOpenaiTextModel(e.target.value)}
                  placeholder="gpt-4o-mini / deepseek-chat"
                  className="w-full h-10 px-3.5 rounded-xl studio-surface-2 text-xs text-[var(--text-primary)] outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {testResult && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
              testResult.ok
                ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-400'
                : 'bg-red-500/10 border border-red-500/25 text-red-400'
            }`}
          >
            {testResult.ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={testing}
            onClick={() => void handleTest()}
            className="h-9 px-4 rounded-xl studio-surface-2 text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {testing ? <Loader2 size={14} className="animate-spin" /> : <PlugZap size={14} />}
            测试连接
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="h-9 px-5 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-text)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            保存配置
          </button>
        </div>
      </div>
    </div>
  );
};
