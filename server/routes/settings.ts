import { Router, Request, Response } from 'express';
import { getAISettings, saveAISettings } from '../db.js';
import { polishPromptWithProvider, testProviderConnection } from '../services/aiProvider.js';

export const settingsRouter = Router();

function maskKey(key: string): string {
  if (!key) return '';
  if (key.length <= 8) return '••••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

settingsRouter.get('/settings', (_req: Request, res: Response) => {
  const s = getAISettings();
  res.json({
    settings: {
      provider: s.provider,
      geminiApiKeyMasked: maskKey(s.geminiApiKey),
      hasGeminiKey: Boolean(s.geminiApiKey),
      geminiImageModel: s.geminiImageModel,
      geminiTextModel: s.geminiTextModel,
      openaiApiKeyMasked: maskKey(s.openaiApiKey),
      hasOpenaiKey: Boolean(s.openaiApiKey),
      openaiBaseUrl: s.openaiBaseUrl,
      openaiImageModel: s.openaiImageModel,
      openaiTextModel: s.openaiTextModel,
    },
  });
});

settingsRouter.put('/settings', (req: Request, res: Response) => {
  const body = req.body as Partial<{
    provider: 'demo' | 'gemini' | 'openai';
    geminiApiKey: string;
    geminiImageModel: string;
    geminiTextModel: string;
    openaiApiKey: string;
    openaiBaseUrl: string;
    openaiImageModel: string;
    openaiTextModel: string;
  }>;

  const patch: Record<string, string> = {};
  if (body.provider && ['demo', 'gemini', 'openai'].includes(body.provider)) {
    patch.provider = body.provider;
  }
  if (typeof body.geminiApiKey === 'string' && !body.geminiApiKey.includes('••••')) {
    patch.geminiApiKey = body.geminiApiKey.trim();
  }
  if (typeof body.geminiImageModel === 'string' && body.geminiImageModel.trim()) {
    patch.geminiImageModel = body.geminiImageModel.trim();
  }
  if (typeof body.geminiTextModel === 'string' && body.geminiTextModel.trim()) {
    patch.geminiTextModel = body.geminiTextModel.trim();
  }
  if (typeof body.openaiApiKey === 'string' && !body.openaiApiKey.includes('••••')) {
    patch.openaiApiKey = body.openaiApiKey.trim();
  }
  if (typeof body.openaiBaseUrl === 'string' && body.openaiBaseUrl.trim()) {
    patch.openaiBaseUrl = body.openaiBaseUrl.trim();
  }
  if (typeof body.openaiImageModel === 'string' && body.openaiImageModel.trim()) {
    patch.openaiImageModel = body.openaiImageModel.trim();
  }
  if (typeof body.openaiTextModel === 'string' && body.openaiTextModel.trim()) {
    patch.openaiTextModel = body.openaiTextModel.trim();
  }

  const updated = saveAISettings(patch);
  res.json({
    ok: true,
    settings: {
      provider: updated.provider,
      geminiApiKeyMasked: maskKey(updated.geminiApiKey),
      hasGeminiKey: Boolean(updated.geminiApiKey),
      geminiImageModel: updated.geminiImageModel,
      geminiTextModel: updated.geminiTextModel,
      openaiApiKeyMasked: maskKey(updated.openaiApiKey),
      hasOpenaiKey: Boolean(updated.openaiApiKey),
      openaiBaseUrl: updated.openaiBaseUrl,
      openaiImageModel: updated.openaiImageModel,
      openaiTextModel: updated.openaiTextModel,
    },
  });
});

settingsRouter.post('/settings/test', async (req: Request, res: Response) => {
  const current = getAISettings();
  const overrides = req.body as Partial<typeof current>;
  const testCfg = {
    ...current,
    provider: overrides.provider || current.provider,
    geminiApiKey:
      overrides.geminiApiKey && !overrides.geminiApiKey.includes('••••')
        ? overrides.geminiApiKey.trim()
        : current.geminiApiKey,
    geminiTextModel: overrides.geminiTextModel || current.geminiTextModel,
    openaiApiKey:
      overrides.openaiApiKey && !overrides.openaiApiKey.includes('••••')
        ? overrides.openaiApiKey.trim()
        : current.openaiApiKey,
    openaiBaseUrl: overrides.openaiBaseUrl || current.openaiBaseUrl,
  };
  const result = await testProviderConnection(testCfg);
  res.json(result);
});

settingsRouter.post('/ai/polish', async (req: Request, res: Response) => {
  const { prompt, contextType } = req.body as { prompt?: string; contextType?: string };
  try {
    const result = await polishPromptWithProvider(prompt || '', contextType || '自由生图');
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({
      error: `提示词润色失败：${err instanceof Error ? err.message : String(err)}`,
    });
  }
});
