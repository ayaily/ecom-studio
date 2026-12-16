<div align="center">

# 灵图素材 · Ecom Studio

**面向电商商家的 AI 商品图片与短视频视觉创作工坊**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-E5484D?style=for-the-badge&logo=github)](https://ayaily.github.io/ecom-studio/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Express + SQLite](https://img.shields.io/badge/Node.js-Express%20%2B%20SQLite-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Docker Ready](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](./Dockerfile)

[🚀 在线体验（免登录第三方平台）](https://ayaily.github.io/ecom-studio/) · [✨ 核心功能](#-核心功能一览) · [🖼️ 界面预览](#️-界面预览) · [🛠️ 快速启动](#️-本地启动与自托管) · [🔑 接入真实 AI](#-接入真实-ai-大模型)

</div>

---

## 📖 项目简介

**灵图素材（Ecom Studio）** 是一套专为淘宝、天猫、抖店、小红书等电商商家打造的 **AI 视觉素材创作平台**，覆盖日常上新与投放全链路：从自由生图、高点击率爆款复刻、主图无损改比例、SKU 搜索图、九宫格买家秀、多款批量换装、链接裂变、搜推套图，到商品短视频生成与历史素材批量 ZIP 打包导出。

项目同时支持**双运行模式**：
- **纯浏览器在线版（GitHub Pages）**：内置 IndexedDB 图片存储 + HTML5 Canvas 实时合成/无损改比例 + 浏览器端 WebM 动效视频生成 + 直连 Gemini / OpenAI API，打开即用、免服务器成本。
- **全栈自托管版（Express + Node SQLite + Sharp）**：支持 Docker / Zeabur / Render 一键部署，服务端统一保管 API Key、处理高画质 `sharp` 图像缩放与多用户数据存储。

---

## 🖼️ 界面预览

### 1. 创作工作台（深色 / 浅色双主题 + 14 套商业摄影案例广场）

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/01-studio-dark.png" alt="自由生图 - 深色模式" />
      <p align="center"><b>深色模式（默认）</b>：6 大创作 Tab、自由生图与商业案例库</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/02-studio-light.png" alt="自由生图 - 浅色模式" />
      <p align="center"><b>浅色模式</b>：一键切换柔和清爽日间主题</p>
    </td>
  </tr>
</table>

### 2. 批量换装（多款 × 5 模特槽位 + 预设/自定义模特组 + 微调） & 视频生成

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/03-tryon-group.png" alt="批量换装与预设模特组" />
      <p align="center"><b>批量换装</b>：预设/自定义模特组一键载入，支持换装部位、模特头、背景与动作微调</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/04-video-gen.png" alt="视频生成" />
      <p align="center"><b>视频生成</b>：支持图生视频、店铺链接转模特与文生视频折叠面板（720p · 9:16 / 16:9）</p>
    </td>
  </tr>
</table>

### 3. 创作历史（筛选 / 批量勾选 / 一键打包 ZIP） & 个人中心数据看板

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/05-history-gallery.png" alt="创作历史与批量管理" />
      <p align="center"><b>创作历史</b>：生成素材/失败任务双视图、时间/发布状态筛选、批量 ZIP 打包与一键补漏</p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/06-profile-overview.png" alt="个人中心与交付趋势" />
      <p align="center"><b>个人中心</b>：近 7 天任务 KPI、图片/视频交付堆叠柱状图、按天汇总与积分流水</p>
    </td>
  </tr>
</table>

### 4. AI 模型与接口设置（Demo 影棚 / Google Gemini / OpenAI 兼容三引擎热切换）

<p align="center">
  <img src="./docs/screenshots/07-ai-settings.png" alt="AI 模型与接口设置" width="82%" />
</p>

---

## ✨ 核心功能一览

### 🎨 六大创作模块
| 模块 | 子功能 / 亮点 |
| --- | --- |
| **自由生图** | `自由创作`（多参考图、`@参考图`、AI 润色提示词、8 种比例含 `21:9` + 9 分类 14 套案例一键填入）<br>`高点击率复刻`（爆款参考图 + 我的商品图双图融合、保留/去文字）<br>`主图改比例`（批量/选文件夹导入、自动拦截 `<500px` 低清图、精准输出 `1440×1920` / `1440×1440`）<br>`SKU搜索图`（粘贴链接/ID 一键读取并勾选 SKU 批量出图） |
| **买家秀** | `自由生成`（产品/模特买家秀，一次 4/6/9 张 + 自动配套真实好评文案）<br>`1:1 复刻`（产品款式图 + 5 参考槽位 + 独立「买家秀模板」管理器） |
| **链接裂变** | 4 步流程（采集素材 → 调整图片 → 确认版本 → 交付素材），图片直链自动拉取，电商链接提供 Mock 演示兜底 |
| **批量换装** | 多款服饰 × 5 模特槽位矩阵试穿（互不混穿）；独立「模特组」管理弹窗；`微调` 支持换装部位、模特头、背景、动作与补充要求 |
| **搜推素材** | `店铺链接`（选第 1–5 张主图批量出搜推套图 + 卖点文案）<br>`复刻模式`（主图 + 3 参考图 + **服饰部位：自动/上衣/下装/全身** + AI 润色） |
| **视频生成** | `图生视频`、`店铺链接`（含 `转模特`）、`文生视频` 折叠面板、`720p · 9:16/16:9 · 5s/10s`、`去文案`，支持浏览器端真实 WebM 预览导出 |

### 📦 任务、历史与商业化运营体系
- **任务中心**：`进行中` / `待处理` / `已结束` 实时轮询进度条，任务失败自动退回积分，支持重试与删除。
- **创作历史**：`生成素材` / `失败任务` 双视图、时间/类型/发布状态/收藏多维筛选、`批量选择` → **一键 ZIP 打包下载**、`标记已发布`、`一键补漏`、支持图片与视频的大图灯箱预览及一键「当参考图」。
- **账号与运营体系**：轻量验证码登录 + 一键体验商家登录（赠 200 积分）、顶栏每日签到（+20 点）、周期阶梯 **生图折扣**（9.8折 / 9.5折 / 9.0折 / 8.5折）、**个人中心** 5 模块统计、**优惠充值** 6 档套餐与 8 分类积分记录、**推荐好友得积分**、**自动下载开关**、**店铺绑定**（千牛多账号共享管理）。
- **自动插件扩展**：内置真实可加载的 Manifest V3 Chrome 扩展包 [`ecom-studio-extension-v1.2.2.zip`](./public/downloads/ecom-studio-extension-v1.2.2.zip) 与 3 步安装引导弹窗。

---

## 🏗️ 技术栈与项目结构

- **前端**：React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide Icons + JSZip
- **后端**：Node.js (v22+/v24+) + Express 5 + 原生 `node:sqlite` + `multer` + `sharp`
- **AI SDK**：官方 `@google/genai`（Gemini Interactions API）+ OpenAI 兼容 REST 适配

```text
ecom-studio/
├── docs/screenshots/          # README 展示截图
├── public/
│   ├── showcase/              # 14 套本地商业摄影案例素材
│   └── downloads/             # Chrome 扩展安装包 (v1.2.2.zip)
├── server/                    # Express 全栈后端
│   ├── db.ts                  # Node 原生 SQLite 数据表与迁移
│   ├── routes/                # auth / upload / tasks / assets / settings / account
│   └── services/              # aiProvider (Gemini/OpenAI/Demo) / demoRenderer / taskRunner
├── src/                       # React 前端应用
│   ├── staticEngine.ts        # 浏览器原生引擎 (IndexedDB + Canvas + MediaRecorder)
│   └── components/            # 6 大创作 Tab / 任务 / 历史 / 个人中心 / 充值 / 店铺 / 扩展弹窗
├── Dockerfile                 # Node 24 生产镜像
└── render.yaml                # Render Blueprint 一键部署配置
```

---

## 🛠️ 本地启动与自托管

### 1. 本地全栈运行（推荐）
```bash
git clone https://github.com/ayaily/ecom-studio.git
cd ecom-studio
npm install

# 构建并单端口启动（前端 + API 一体化运行）
npm run build && npm start
# 打开 http://localhost:3001
```

开发模式（前后端热更新）：
```bash
npm run dev
# 前端 http://localhost:5173 | 后端 http://127.0.0.1:3001
```

### 2. Docker / 云端自托管
```bash
docker build -t ecom-studio .
docker run -p 3001:3001 -e AI_PROVIDER=demo ecom-studio
```
也支持直接导入至 **Zeabur** / **Render** / **Railway** 自动按仓库内 `Dockerfile` 部署上线。

---

## 🔑 接入真实 AI 大模型

默认以 **Demo 本地商业影棚** 模式运行（免 API Key 即可跑通全部功能）。需要接入真实大模型时，只需点击左侧导航 **AI设置**（或在 `.env` 中配置）：

- **Google Gemini API**：填入 `GEMINI_API_KEY`，支持 `gemini-nano-banana-2.1` / `gemini-nano-banana-3` 多图参考生图 + `gemini-4-hydrogen` 文案润色。
- **OpenAI 兼容接口 / 中转站**：填入 `OPENAI_BASE_URL` 与 `OPENAI_API_KEY`，支持 `gpt-image-1`、DeepSeek 或任意 OneAPI / NewAPI 中转服务。

---

<div align="center">
  <sub>独立第三方开源电商 AI 视觉创作工坊 · MIT License</sub>
</div>
