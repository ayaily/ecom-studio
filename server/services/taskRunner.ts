import crypto from 'node:crypto';
import { db } from '../db.js';
import { generateImageWithProvider } from './aiProvider.js';
import { BUYER_SHOW_SCENES, renderAspectResizeImage, resolveLocalFilePath } from './demoRenderer.js';

interface TaskRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  status: string;
  provider: string;
  model: string;
  prompt: string;
  params_json: string;
  input_files_json: string;
  cost_points: number;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function updateTaskProgress(taskId: string, status: string, progress: number, errorMessage?: string | null) {
  db.prepare(
    `UPDATE tasks SET status = ?, progress = ?, error_message = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(status, progress, errorMessage ?? null, taskId);
}

function insertAsset(asset: {
  userId: string;
  taskId: string;
  kind?: 'image' | 'video';
  moduleType: string;
  url: string;
  localPath: string;
  width: number;
  height: number;
  aspectRatio: string;
  prompt: string;
  caption: string;
  productId?: string;
}) {
  const id = `ast_${crypto.randomUUID().slice(0, 12)}`;
  db.prepare(
    `INSERT INTO assets (id, user_id, task_id, kind, module_type, url, local_path, width, height, aspect_ratio, prompt, caption, product_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    asset.userId,
    asset.taskId,
    asset.kind || 'image',
    asset.moduleType,
    asset.url,
    asset.localPath,
    asset.width,
    asset.height,
    asset.aspectRatio,
    asset.prompt,
    asset.caption,
    asset.productId || ''
  );
  return id;
}

export function enqueueTask(taskId: string) {
  setImmediate(() => {
    runTask(taskId).catch((err) => {
      console.error(`[taskRunner] Unhandled error on task ${taskId}:`, err);
    });
  });
}

async function runTask(taskId: string) {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId) as TaskRow | undefined;
  if (!task) return;

  const params = JSON.parse(task.params_json || '{}') as Record<string, unknown>;
  const inputFiles = JSON.parse(task.input_files_json || '[]') as string[];

  updateTaskProgress(taskId, 'running', 8);

  try {
    interface JobSpec {
      prompt: string;
      aspectRatio: string;
      quality: string;
      referenceFiles: string[];
      moduleLabel: string;
      badgeText: string;
      caption: string;
      isResize?: boolean;
      resizeSource?: string;
      resizeTarget?: '3:4' | '1:1';
      resizeLayout?: 'fidelity' | 'smart';
    }

    const jobs: JobSpec[] = [];

    if (task.type === 'free_generate') {
      const count = Math.min(Math.max(Number(params.count) || 1, 1), 4);
      const aspectRatio = String(params.aspectRatio || '3:4');
      const quality = String(params.quality || '2K');
      for (let i = 0; i < count; i++) {
        jobs.push({
          prompt: task.prompt || '高级感极简电商商品主图，柔和商业棚拍光影',
          aspectRatio,
          quality,
          referenceFiles: inputFiles,
          moduleLabel: '自由生图',
          badgeText: `自由生图 · 方案 ${i + 1}`,
          caption: `自由生图 (${aspectRatio} · ${quality})`,
        });
      }
    } else if (task.type === 'ctr_replica') {
      const viralRefs = (params.viralRefs as string[]) || [];
      const productImgs = (params.productImgs as string[]) || [];
      const countPerViral = Math.min(Math.max(Number(params.countPerViral) || 1, 1), 3);
      const aspectRatio = String(params.aspectRatio || '3:4');
      const quality = String(params.quality || '2K');
      const keepText = Boolean(params.keepText);
      const targets = viralRefs.length > 0 ? viralRefs : [''];
      let idx = 0;
      for (const vRef of targets) {
        for (let c = 0; c < countPerViral; c++) {
          idx++;
          const refs = [...productImgs, ...(vRef ? [vRef] : [])];
          const prompt = [
            '电商高点击率爆款主图复刻：借用参考图构图、模特姿势与高级布光，主角严格保持上传商品的款式、颜色与材质细节不变。',
            keepText ? '可保留原构图促销排版空间。' : '画面纯净无多余文字水印。',
            task.prompt ? `补充要求：${task.prompt}` : '',
          ]
            .filter(Boolean)
            .join(' ');
          jobs.push({
            prompt,
            aspectRatio: aspectRatio === 'sync' ? '3:4' : aspectRatio,
            quality,
            referenceFiles: refs,
            moduleLabel: '高点击率复刻',
            badgeText: `高点击率复刻 · 第 ${idx} 张`,
            caption: `爆款复刻方案 ${idx} (${keepText ? '保留文字排版' : '纯净无字'})`,
          });
        }
      }
    } else if (task.type === 'aspect_resize') {
      const targetRatio = params.targetRatio === '1:1' ? '1:1' : '3:4';
      const layoutMode = params.layoutMode === 'smart' ? 'smart' : 'fidelity';
      for (let i = 0; i < inputFiles.length; i++) {
        jobs.push({
          prompt: `主图改比例 ${targetRatio} (${layoutMode === 'smart' ? '智能排版' : '原图保真'})`,
          aspectRatio: targetRatio,
          quality: '2K',
          referenceFiles: [inputFiles[i]],
          moduleLabel: '主图改比例',
          badgeText: `改比例 ${targetRatio} · 图 ${i + 1}`,
          caption: `主图已转换为 ${targetRatio} (${targetRatio === '3:4' ? '1440×1920' : '1440×1440'})`,
          isResize: true,
          resizeSource: inputFiles[i],
          resizeTarget: targetRatio,
          resizeLayout: layoutMode,
        });
      }
    } else if (task.type === 'buyer_show') {
      const count = Math.min(Math.max(Number(params.count) || 9, 1), 9);
      const showMode = params.showMode === 'model' ? '模特买家秀' : '产品买家秀';
      const productName = String(params.productName || '精选商品');
      const aspectRatio = params.aspectRatio === '1:1' ? '1:1' : '3:4';
      for (let i = 0; i < count; i++) {
        const scene = BUYER_SHOW_SCENES[i % BUYER_SHOW_SCENES.length];
        const prompt = `真实电商${showMode}，商品：${productName}。场景角度：${scene.label}。手机原相机自然实拍质感，光线真实，保持商品外观与上传产品图完全一致。${task.prompt ? `补充要求：${task.prompt}` : ''}`;
        jobs.push({
          prompt,
          aspectRatio,
          quality: '1K',
          referenceFiles: inputFiles,
          moduleLabel: showMode,
          badgeText: `${showMode} · ${scene.label}`,
          caption: `【${scene.label}】${scene.note}`,
        });
      }
    } else if (task.type === 'buyer_show_replica') {
      const productImgs = (params.productImgs as string[]) || [];
      const refImgs = (params.refImgs as string[]) || [];
      const aspectRatio = String(params.aspectRatio || '3:4');
      const targets = refImgs.length > 0 ? refImgs : [''];
      targets.forEach((ref, i) => {
        const scene = BUYER_SHOW_SCENES[i % BUYER_SHOW_SCENES.length];
        const refs = [...productImgs, ...(ref ? [ref] : [])];
        const prompt = `1:1 复刻买家秀实拍风格：严格还原参考图的居家/生活拍摄机位、光线与构图氛围，将主体无缝替换为上传的商品款式。${task.prompt ? `补充要求：${task.prompt}` : ''}`;
        jobs.push({
          prompt,
          aspectRatio: aspectRatio === 'follow' ? '3:4' : aspectRatio,
          quality: '1K',
          referenceFiles: refs,
          moduleLabel: '买家秀 1:1 复刻',
          badgeText: `买家秀复刻 · 槽位 ${i + 1}`,
          caption: `【1:1 复刻】${scene.note}`,
        });
      });
    } else if (task.type === 'batch_tryon') {
      const productImgs = (params.productImgs as string[]) || [];
      const modelImgs = (params.modelImgs as string[]) || [];
      const perModelCount = Math.min(Math.max(Number(params.perModelCount) || 1, 1), 3);
      const aspectRatio = String(params.aspectRatio || '3:4');
      const tweak = (params.tweak as Record<string, string>) || {};
      const garmentScope = tweak.garmentScope || '整套';
      const modelHead = tweak.modelHead || '原样';
      const background = tweak.background || '原样微调';
      const pose = tweak.pose || '原样微调';
      const extraNote = tweak.extraNote || '';

      let idx = 0;
      for (let pIdx = 0; pIdx < productImgs.length; pIdx++) {
        for (let mIdx = 0; mIdx < modelImgs.length; mIdx++) {
          for (let c = 0; c < perModelCount; c++) {
            idx++;
            const prompt = [
              `电商专业虚拟换装：将第一张商品款式图（${garmentScope}）自然精准穿戴到第二张模特身上，保持服饰版型、面料肌理、印花图案与颜色高度一致。`,
              `模特头部：${modelHead}；背景风格：${background}；姿势动作：${pose}。`,
              extraNote ? `补充要求：${extraNote}` : '',
            ]
              .filter(Boolean)
              .join(' ');
            jobs.push({
              prompt,
              aspectRatio: aspectRatio === 'auto' ? '3:4' : aspectRatio,
              quality: '2K',
              referenceFiles: [productImgs[pIdx], modelImgs[mIdx]],
              moduleLabel: '批量换装',
              badgeText: `款 ${pIdx + 1} × 模特 ${mIdx + 1}${perModelCount > 1 ? ` · #${c + 1}` : ''}`,
              caption: `批量换装 · 款${pIdx + 1}×模特${mIdx + 1} (${garmentScope} / ${background})`,
            });
          }
        }
      }
    } else if (task.type === 'link_fission') {
      const selectedImages = (params.selectedImages as string[]) || inputFiles;
      const stylePrompt = task.prompt || '重绘高级电商主图背景，保持商品主体清晰，增强商业质感与立体光影';
      const aspectRatio = String(params.aspectRatio || '3:4');
      selectedImages.forEach((img, i) => {
        jobs.push({
          prompt: stylePrompt,
          aspectRatio,
          quality: '2K',
          referenceFiles: [img],
          moduleLabel: '链接裂变',
          badgeText: `裂变精修 · 图 ${i + 1}`,
          caption: `链接裂变重绘主图 #${i + 1}`,
        });
      });
    } else if (task.type === 'sku_search') {
      const skus = (params.skus as Array<{ skuId: string; label: string; image: string }>) || [];
      skus.forEach((sku, i) => {
        jobs.push({
          prompt: `高点击率电商 SKU 搜索白底/浅灰棚拍图，规格：${sku.label}，主体清晰端正无遮挡，柔和商业无影光。`,
          aspectRatio: '1:1',
          quality: '2K',
          referenceFiles: sku.image ? [sku.image] : [],
          moduleLabel: 'SKU搜索图',
          badgeText: `SKU · ${sku.label}`,
          caption: `SKU搜索图 (${sku.skuId} · ${sku.label})`,
        });
      });
    } else if (task.type === 'search_material') {
      const mode = params.mode === 'replica' ? 'replica' : 'shop';
      const aspectRatio = params.aspectRatio === '1:1' ? '1:1' : '3:4';
      const garmentPart = String(params.garmentPart || '自动');
      const count = mode === 'replica' ? 4 : 6;
      const copySnippets = [
        '爆款高转化主图｜高级极简显气质，一眼种草下单',
        '细节实拍放大｜面料垂坠有质感，搜索流高点击首图',
        '通勤/约会百搭｜显瘦剪裁不挑身材，回头率拉满',
        '秋冬氛围感大片｜柔和自然光线，高客单高级质感',
        '多场景穿搭推荐｜推荐流猜你喜欢高曝光构图',
        '核心卖点直出｜干净留白背景，商品主角极致吸睛',
      ];
      for (let i = 0; i < count; i++) {
        jobs.push({
          prompt: `电商搜推高点击素材（${mode === 'replica' ? `复刻模式·服饰部位:${garmentPart}` : '店铺链接'}）：${task.prompt || copySnippets[i % copySnippets.length]}`,
          aspectRatio,
          quality: '2K',
          referenceFiles: inputFiles,
          moduleLabel: '搜推素材',
          badgeText: `搜推套图 · 第 ${i + 1} 张`,
          caption: `【搜推文案】${copySnippets[i % copySnippets.length]}`,
        });
      }
    } else if (task.type === 'video_gen') {
      const aspectRatio = params.aspectRatio === '16:9' ? '16:9' : '9:16';
      const duration = Number(params.duration) || 10;
      const removeText = Boolean(params.removeText);
      const count = Math.min(Math.max(Number(params.count) || 1, 1), 3);
      for (let i = 0; i < count; i++) {
        jobs.push({
          prompt: `电商商品短视频分镜（${aspectRatio} · ${duration}秒 · ${removeText ? '纯净去文案' : '含字幕节奏'}）：${task.prompt || '缓慢推近展示商品精致材质纹理，柔和高级商业光影流转'}`,
          aspectRatio,
          quality: '1K',
          referenceFiles: inputFiles,
          moduleLabel: '视频生成',
          badgeText: `720p · ${duration}s 视频预览 #${i + 1}`,
          caption: `商品短视频 (${aspectRatio} · 720p · ${duration}秒${removeText ? ' · 已去文案' : ''})`,
        });
      }
    }

    if (jobs.length === 0) {
      throw new Error('没有可执行的生成项，请检查素材是否完整');
    }

    let actualProviderUsed = task.provider;

    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      const outFileName = `${taskId}_${i + 1}_${crypto.randomBytes(3).toString('hex')}.png`;

      if (job.isResize && job.resizeSource) {
        const localSource = resolveLocalFilePath(job.resizeSource);
        if (!localSource) {
          throw new Error(`找不到源图片：${job.resizeSource}`);
        }
        await delay(260);
        const resized = await renderAspectResizeImage({
          sourcePath: localSource,
          targetRatio: job.resizeTarget || '3:4',
          layoutMode: job.resizeLayout || 'fidelity',
          outFileName,
        });
        insertAsset({
          userId: task.user_id,
          taskId,
          moduleType: task.type,
          url: resized.url,
          localPath: resized.filePath,
          width: resized.width,
          height: resized.height,
          aspectRatio: job.aspectRatio,
          prompt: job.prompt,
          caption: job.caption,
        });
      } else {
        // Gentle pacing in Demo Mode so the task center progress bar feels alive
        if (task.provider === 'demo') {
          await delay(420);
        }
        const generated = await generateImageWithProvider({
          prompt: job.prompt,
          aspectRatio: job.aspectRatio,
          quality: job.quality,
          referenceFiles: job.referenceFiles,
          moduleLabel: job.moduleLabel,
          variantIndex: i,
          badgeText: job.badgeText,
          caption: job.caption,
          outFileName,
          overrideModel: task.model,
        });
        actualProviderUsed = generated.providerUsed;
        insertAsset({
          userId: task.user_id,
          taskId,
          moduleType: task.type,
          url: generated.url,
          localPath: generated.filePath,
          width: generated.width,
          height: generated.height,
          aspectRatio: job.aspectRatio,
          prompt: job.prompt,
          caption: generated.caption,
        });
      }

      const pct = Math.min(95, Math.round(((i + 1) / jobs.length) * 90) + 5);
      updateTaskProgress(taskId, 'running', pct);
    }

    db.prepare(
      `UPDATE tasks SET status = 'completed', progress = 100, provider = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(actualProviderUsed, taskId);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    updateTaskProgress(taskId, 'failed', 100, message);
    // Refund points automatically on failure
    if (task.cost_points > 0) {
      db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(task.cost_points, task.user_id);
      db.prepare(
        `INSERT INTO points_log (id, user_id, delta, reason, task_id) VALUES (?, ?, ?, ?, ?)`
      ).run(`pl_${crypto.randomUUID().slice(0, 10)}`, task.user_id, task.cost_points, `任务失败退回积分：${task.title}`, taskId);
    }
  }
}
