import type { ShowcaseItem } from '../types';

const withBase = (p: string) => `${(import.meta.env.BASE_URL || '/').replace(/\/+$/, '')}/${p.replace(/^\/+/, '')}`;

export const SHOWCASE_CATEGORIES = [
  '全部',
  '内衣文胸',
  '通勤套装',
  '大衣 · 西装',
  '衬衫 · 西装',
  '度假套装',
  '连衣裙',
  '西装外套',
  '运动套装',
] as const;

export const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'case-1',
    title: '冷调极简',
    category: '通勤套装',
    image: withBase('showcase/case-minimal-silver.svg'),
    prompt: '冷银高级灰无缝背景，黑发短发模特正面半身，冷调均匀柔光，金属银灰极简质感，高冷克制的国际时装大片，突出服装剪裁轮廓',
  },
  {
    id: 'case-2',
    title: '奢华蕾丝',
    category: '内衣文胸',
    image: withBase('showcase/case-luxury-lace.svg'),
    prompt: '法式复古暗调丝绒背景，暖金色轮廓侧光，精致蕾丝刺绣面料细节清晰可见，高级内衣品牌画报氛围，柔焦层次感',
  },
  {
    id: 'case-3',
    title: '柔雾舒适',
    category: '内衣文胸',
    image: withBase('showcase/case-soft-mist.svg'),
    prompt: '奶油柔雾浅米背景，自然清晨漫射窗光，亲肤莫代尔针织质感特写，温柔松弛的居家内衣商业大片，干净透亮',
  },
  {
    id: 'case-4',
    title: '奶油裸感',
    category: '通勤套装',
    image: withBase('showcase/case-cream-nude.svg'),
    prompt: '暖杏燕麦色影棚纯色背景，柔和顶光与自然面部补光，极简高级裸感色调，突出垂坠面料质感与温婉职场气质',
  },
  {
    id: 'case-5',
    title: '黑白老钱',
    category: '大衣 · 西装',
    image: withBase('showcase/case-old-money.svg'),
    prompt: '经典黑白胶片高对比度棚拍，极简建筑线条背景，廓形羊毛大衣精致纹理，静奢老钱风时装杂志封面构图',
  },
  {
    id: 'case-6',
    title: '静奢驼调',
    category: '大衣 · 西装',
    image: withBase('showcase/case-camel-luxe.svg'),
    prompt: '高级暖驼色艺术微水泥背景，秋冬午后斜阳暖光，羊绒大衣细腻绒毛质感，低饱和高级静奢商业主图',
  },
  {
    id: 'case-7',
    title: '极简纯白',
    category: '衬衫 · 西装',
    image: withBase('showcase/case-pure-white.svg'),
    prompt: '极简纯净浅灰白无缝影棚，柔和无影柔光箱布光，挺括衬衫与西装裤利落线条，清爽高点击率电商标准棚拍主图',
  },
  {
    id: 'case-8',
    title: '南法假日',
    category: '度假套装',
    image: withBase('showcase/case-riviera-holiday.svg'),
    prompt: '南法石灰岩墙面与斑驳树影，温暖自然日光，轻盈亚麻度假套装随风微动，松弛惬意的法式海岛度假氛围',
  },
  {
    id: 'case-9',
    title: '复古碎花',
    category: '连衣裙',
    image: withBase('showcase/case-floral-vintage.svg'),
    prompt: '复古木质窗框与柔和夕阳余晖，法式茶歇碎花连衣裙半身特写，胶片暖调肤色，浪漫温柔的氛围感女装大片',
  },
  {
    id: 'case-10',
    title: '花园印花',
    category: '连衣裙',
    image: withBase('showcase/case-garden-print.svg'),
    prompt: '清晨莫奈花园浅绿虚化背景，清透自然逆光发丝光，真丝植物印花连衣裙飘逸轻盈，春日清新高转化女装主图',
  },
  {
    id: 'case-11',
    title: '街头酷黑',
    category: '西装外套',
    image: withBase('showcase/case-street-black.svg'),
    prompt: '冷调暗灰都市建筑外景，利落廓形黑色西装外套，微仰拍显高比例，高级冷冽的潮流高街商业街拍',
  },
  {
    id: 'case-12',
    title: '奶咖瑜伽',
    category: '运动套装',
    image: withBase('showcase/case-yoga-latte.svg'),
    prompt: '奶油浅咖色极简普拉提教室，大面积落地窗自然采光，裸感瑜伽运动套装贴合曲线，健康舒展的高级运动生活方式大片',
  },
  {
    id: 'case-13',
    title: '湖蓝活力',
    category: '运动套装',
    image: withBase('showcase/case-lake-blue.svg'),
    prompt: '清透冰湖蓝与浅灰极简运动空间，明快高能量棚拍光线，专业速干防晒运动套装，展现轻盈动感与清爽透气感',
  },
  {
    id: 'case-14',
    title: '落日度假',
    category: '度假套装',
    image: withBase('showcase/case-sunset-resort.svg'),
    prompt: '黄金时刻海边落日暖橙色调，逆光柔和光晕勾勒裙摆轮廓，轻奢度假露背长裙，极具吸睛力的氛围感爆款首图',
  },
];

export const MODULE_LABELS: Record<string, string> = {
  free_generate: '自由生图',
  ctr_replica: '高点击率复刻',
  aspect_resize: '主图改比例',
  sku_search: 'SKU搜索图',
  buyer_show: '买家秀',
  buyer_show_replica: '买家秀复刻',
  batch_tryon: '批量换装',
  link_fission: '链接裂变',
  search_material: '搜推素材',
  video_gen: '视频生成',
};

export const RECHARGE_PACKAGES = [
  { id: 'pkg-99', priceCny: 99, basePoints: 990, bonusPoints: 120, totalPoints: 1110, tag: '入门推荐' },
  { id: 'pkg-399', priceCny: 399, basePoints: 3990, bonusPoints: 560, totalPoints: 4550, tag: '店铺常用' },
  { id: 'pkg-1299', priceCny: 1299, basePoints: 12990, bonusPoints: 2080, totalPoints: 15070, tag: '高性价比' },
  { id: 'pkg-3980', priceCny: 3980, basePoints: 39800, bonusPoints: 6800, totalPoints: 46600, tag: '多店批量' },
  { id: 'pkg-9980', priceCny: 9980, basePoints: 99800, bonusPoints: 18000, totalPoints: 117800, tag: '团队首选' },
  { id: 'pkg-16800', priceCny: 16800, basePoints: 168000, bonusPoints: 34000, totalPoints: 202000, tag: '机构定制' },
] as const;

export const DISCOUNT_TIERS = [
  { threshold: 500, rate: 98, label: '9.8折' },
  { threshold: 2000, rate: 95, label: '9.5折' },
  { threshold: 6000, rate: 90, label: '9.0折' },
  { threshold: 15000, rate: 85, label: '8.5折' },
];
