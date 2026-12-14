import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';
import { AISettings, getAISettings, OUTPUTS_DIR } from '../db.js';
import { renderDemoStudioImage, resolveLocalFilePath } from './demoRenderer.js';

export interface GenerateImageParams {
  prompt: string;
  aspectRatio: string;
  quality?: string;
  referenceFiles?: string[];
  moduleLabel: string;
  variantIndex: number;
  badgeText?: string;
  caption?: string;
  outFileName: string;
  overrideModel?: string;
}

export interface GeneratedImageResult {
  filePath: string;
  url: string;
  width: number;
  height: number;
  caption: string;
  providerUsed: 'demo' | 'gemini' | 'openai';
}

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  return 'image/png';
}

async function loadImageAsPngBase64(filePath: string): Promise<{ data: string; mime_type: string }> {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.svg') {
    const pngBuf = await sharp(filePath).png().toBuffer();
    return { data: pngBuf.toString('base64'), mime_type: 'image/png' };
  }
  const buf = fs.readFileSync(filePath);
  return { data: buf.toString('base64'), mime_type: getMimeType(filePath) };
}

function mapAspectToOpenAISize(aspectRatio: string): string {
  switch (aspectRatio) {
    case '1:1':
      return '1024x1024';
    case '3:4':
    case '2:3':
    case '9:16':
      return '1024x1536';
    case '4:3':
    case '3:2':
    case '16:9':
    case '21:9':
      return '1536x1024';
    default:
      return '1024x1536';
  }
}

export async function generateImageWithProvider(params: GenerateImageParams): Promise<GeneratedImageResult> {
  const settings = getAISettings();
  const effectiveProvider =
    params.overrideModel === 'demo-studio-v1'
      ? 'demo'
      : settings.provider === 'gemini' && settings.geminiApiKey
        ? 'gemini'
        : settings.provider === 'openai' && settings.openaiApiKey
          ? 'openai'
          : 'demo';

  if (effectiveProvider === 'gemini') {
    return generateWithGemini(settings, params);
  }
  if (effectiveProvider === 'openai') {
    return generateWithOpenAI(settings, params);
  }

  const demoRes = await renderDemoStudioImage({
    moduleLabel: params.moduleLabel,
    prompt: params.prompt,
    aspectRatio: params.aspectRatio,
    quality: params.quality,
    variantIndex: params.variantIndex,
    sourceImages: params.referenceFiles,
    badgeText: params.badgeText,
    caption: params.caption,
    outFileName: params.outFileName,
  });
  return { ...demoRes, providerUsed: 'demo' };
}

async function generateWithGemini(
  settings: AISettings,
  params: GenerateImageParams
): Promise<GeneratedImageResult> {
  const model =
    params.overrideModel && params.overrideModel.startsWith('gemini-')
      ? params.overrideModel
      : settings.geminiImageModel || 'gemini-nano-banana-2.1';

  const ai = new GoogleGenAI({
    apiKey: settings.geminiApiKey,
    httpOptions: { timeout: 180_000 },
  });

  const resolvedRefs = (params.referenceFiles || [])
    .map(resolveLocalFilePath)
    .filter((p): p is string => Boolean(p));

  const inputParts: Array<{ type: 'image'; mime_type: string; data: string } | { type: 'text'; text: string }> = [];
  for (const refPath of resolvedRefs.slice(0, 6)) {
    const img = await loadImageAsPngBase64(refPath);
    inputParts.push({
      type: 'image',
      mime_type: img.mime_type,
      data: img.data,
    });
  }
  inputParts.push({
    type: 'text',
    text: params.prompt,
  });

  const imageSize = params.quality === '2K' ? '2K' : '1K';
  const aspectRatio = ['1:1', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9', '21:9'].includes(params.aspectRatio)
    ? params.aspectRatio
    : '3:4';

  const interaction = await ai.interactions.create({
    model,
    input: inputParts.length === 1 ? params.prompt : (inputParts as never),
    response_modalities: ['image'],
    response_format: {
      type: 'image',
      aspect_ratio: aspectRatio as never,
      image_size: imageSize as never,
    },
  } as never);

  const imageData = (interaction as unknown as { output_image?: { data?: string } }).output_image?.data;
  if (!imageData) {
    throw new Error('Gemini API 未返回图片数据，请检查模型权限或提示词内容。');
  }

  const outPath = path.join(OUTPUTS_DIR, params.outFileName);
  const buffer = Buffer.from(imageData, 'base64');
  const meta = await sharp(buffer).metadata();
  await sharp(buffer).png().toFile(outPath);

  return {
    filePath: outPath,
    url: `/outputs/${params.outFileName}`,
    width: meta.width || 1024,
    height: meta.height || 1365,
    caption: params.caption || `${params.moduleLabel} · ${model}`,
    providerUsed: 'gemini',
  };
}

async function generateWithOpenAI(
  settings: AISettings,
  params: GenerateImageParams
): Promise<GeneratedImageResult> {
  const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model =
    params.overrideModel && !params.overrideModel.startsWith('gemini-') && params.overrideModel !== 'demo-studio-v1'
      ? params.overrideModel
      : settings.openaiImageModel || 'gpt-image-1';

  const size = mapAspectToOpenAISize(params.aspectRatio);
  const resp = await fetch(`${baseUrl}/images/generations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.openaiApiKey}`,
    },
    body: JSON.stringify({
      model,
      prompt: params.prompt,
      size,
      n: 1,
      response_format: 'b64_json',
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`OpenAI 兼容接口错误 (${resp.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await resp.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
  const first = json.data?.[0];
  let buffer: Buffer;

  if (first?.b64_json) {
    buffer = Buffer.from(first.b64_json, 'base64');
  } else if (first?.url) {
    const imgResp = await fetch(first.url);
    buffer = Buffer.from(await imgResp.arrayBuffer());
  } else {
    throw new Error('接口未返回有效的图片数据');
  }

  const outPath = path.join(OUTPUTS_DIR, params.outFileName);
  const meta = await sharp(buffer).metadata();
  await sharp(buffer).png().toFile(outPath);

  return {
    filePath: outPath,
    url: `/outputs/${params.outFileName}`,
    width: meta.width || 1024,
    height: meta.height || 1536,
    caption: params.caption || `${params.moduleLabel} · ${model}`,
    providerUsed: 'openai',
  };
}

export async function polishPromptWithProvider(rawPrompt: string, contextType: string): Promise<{ polished: string; providerUsed: string }> {
  const settings = getAISettings();
  const baseText = rawPrompt.trim();

  const systemInstruction =
    '你是资深电商视觉导演与商业摄影师。请把用户的简短需求润色成适合 AI 生图的高点击率中文电商摄影提示词，包含构图视角、光线氛围、质感细节、背景层次与高级商业色调，控制在 70-120 字以内，只输出润色后的提示词本身，不要加任何前后缀解释。';

  const userQuery = `创作场景：${contextType}\n原始需求：${baseText || '高级感电商商品主图，主体突出，商业柔光棚拍'}`;

  if (settings.provider === 'gemini' && settings.geminiApiKey) {
    const ai = new GoogleGenAI({ apiKey: settings.geminiApiKey });
    const interaction = await ai.interactions.create({
      model: settings.geminiTextModel || 'gemini-4-hydrogen',
      system_instruction: systemInstruction,
      input: userQuery,
    } as never);
    const out = (interaction as unknown as { output_text?: string }).output_text?.trim();
    if (out) return { polished: out, providerUsed: 'gemini' };
  }

  if (settings.provider === 'openai' && settings.openaiApiKey) {
    const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: settings.openaiTextModel || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userQuery },
        ],
        temperature: 0.7,
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const out = data.choices?.[0]?.message?.content?.trim();
      if (out) return { polished: out, providerUsed: 'openai' };
    }
  }

  // Intelligent local e-commerce prompt enhancement in Demo mode
  const presetSuffix =
    contextType.includes('买家秀')
      ? '，自然手机实拍视角，柔和室内窗光，真实居家生活背景，面料与做工细节清晰自然，无明显滤镜感，高信任度真实买家反馈质感'
      : contextType.includes('换装')
        ? '，服装版型与褶皱自然贴合身形，棚拍柔和主光配轮廓光，高级极简浅灰背景，杂志级商业画报清晰度，保留原有商品款式细节'
        : '，商业级棚拍柔和漫射光，高级极简留白构图，主体居中质感细腻，微距级材质纹理与真实自然阴影，2K 高清电商高点击率主图风格';

  return {
    polished: `${baseText || '高级极简电商商品主角视觉'}${presetSuffix}`,
    providerUsed: 'demo',
  };
}

export async function testProviderConnection(settings: AISettings): Promise<{ ok: boolean; message: string }> {
  if (settings.provider === 'demo') {
    return { ok: true, message: 'Demo 演示模式运行正常（无需 API Key，支持本地真实图片合成与改比例）' };
  }

  if (settings.provider === 'gemini') {
    if (!settings.geminiApiKey) {
      return { ok: false, message: '请先填写 Gemini API Key' };
    }
    try {
      const ai = new GoogleGenAI({ apiKey: settings.geminiApiKey });
      const res = await ai.interactions.create({
        model: settings.geminiTextModel || 'gemini-4-hydrogen',
        input: 'Reply with OK',
      } as never);
      const text = (res as unknown as { output_text?: string }).output_text;
      return { ok: true, message: `Gemini 连接成功（响应：${(text || 'OK').slice(0, 20)}）` };
    } catch (err) {
      return { ok: false, message: `Gemini 连接失败：${err instanceof Error ? err.message : String(err)}` };
    }
  }

  if (settings.provider === 'openai') {
    if (!settings.openaiApiKey) {
      return { ok: false, message: '请先填写 OpenAI 兼容 API Key' };
    }
    try {
      const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
      const resp = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: `Bearer ${settings.openaiApiKey}` },
      });
      if (!resp.ok) {
        return { ok: false, message: `接口返回 HTTP ${resp.status}，请检查 Base URL 与 Key` };
      }
      return { ok: true, message: `OpenAI 兼容接口连接成功 (${baseUrl})` };
    } catch (err) {
      return { ok: false, message: `网络请求失败：${err instanceof Error ? err.message : String(err)}` };
    }
  }

  return { ok: false, message: '未知 Provider' };
}
