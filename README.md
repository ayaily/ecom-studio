# 灵图素材（Ecom Studio MVP）

面向电商商家的 AI 商品图片与视觉创作工坊（React + Vite + Tailwind CSS + Express + Node SQLite）。

## 在线访问（GitHub Pages）

- **在线体验地址**：https://ayaily.github.io/ecom-studio/（推送到 `main` 分支自动通过 GitHub Actions 构建发布）

## 全栈自托管（可选）

### 方式一：Render 一键 Blueprint 部署（推荐 · 免费套餐即可运行全栈）

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/ayaily/ecom-studio)

点击上方按钮或访问：https://render.com/deploy?repo=https://github.com/ayaily/ecom-studio

Render 会自动读取仓库内的 `render.yaml` 与 `Dockerfile`，几分钟内即可生成可公网访问的 `https://ecom-studio-xxxx.onrender.com` 网址。

### 方式二：Zeabur 部署（国内访问更快）

1. 登录 [Zeabur](https://zeabur.com/)（使用 GitHub 账号登录）
2. 点击 **Create Project** → **Deploy New Service** → **Git** → 选择 **`ayaily/ecom-studio`**
3. Zeabur 自动识别 `Dockerfile` 构建，在 **Networking** 面板绑定免费 `.zeabur.app` 域名即可访问。

> 提示：默认以 **Demo 本地商业影棚** 模式运行（免 Key 可直接体验）；可在网页左侧 **AI设置** 中或部署平台环境变量中填入 `GEMINI_API_KEY` / `OPENAI_API_KEY` 切换真实大模型。

---

## 核心功能

1. **自由生图**：
   - **自由创作**：多参考图上传、`@参考图` 引用、AI 润色提示词、比例/画质/数量设置 + 9 分类 14 套案例广场（一键「填入提示词 / 当参考图」）。
   - **高点击率复刻**：爆款参考图 + 我的商品图双图融合、文字排版区控制。
   - **主图改比例**：基于 `sharp` 高画质无损扩边与智能排版，精准输出 `3:4 (1440×1920)` 与 `1:1 (1440×1440)`。
2. **买家秀**：
   - **自由生成**：产品买家秀 / 模特买家秀，一次输出 4/6/9 张并自动匹配真实买家好评文案。
   - **1:1 复刻**：商品款式图 + 5 槽位参考买家秀复刻。
3. **批量换装**：
   - 多商品款 × 5 模特槽位矩阵试穿（互不混穿）、成品比例/微调弹层（换装部位/模特头/背景/动作/补充要求）、内置预设模特组与自定义模特组保存。
4. **链接裂变**：
   - 4 步采集与重绘流程（直链图片自动下载，电商平台链接提供通用解析 + Mock 兜底）。
5. **任务中心 & 创作历史**：
   - 进行中/待处理/已结束实时轮询、搜索与类型筛选、失败自动退回积分、原图下载、收藏筛选、灯箱预览与一键「当参考图」。
6. **本地轻量账号与积分 + AI 引擎动态切换**：
   - 手机号/邮箱模拟验证码（`123456`）与一键体验商家登录、每日签到 `+20`、积分流水明细。
   - 内置 **Demo 本地商业影棚**、**Google Gemini API**（Nano Banana 2.1 / 3 + Gemini 4 Hydrogen）、**OpenAI 兼容接口 / 中转站**（GPT-Image / DeepSeek）。

## 本地开发

```bash
npm install
npm run build && npm start
# 访问 http://localhost:3001
```
