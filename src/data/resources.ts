import apiHome from './home.json';
import rateMeta from './rate-meta.json';

export type ResourceKind = 'station' | 'api';
export type ResourceStatus = 'collecting' | 'open' | 'review' | 'paused';
export type ResourceCategory = 'station' | 'direct' | 'cloud' | 'partner' | 'api';

/** 管理员维护的平台自有资源的固定 ownerId；与供给方上架（真实用户 id）区分 */
export const PLATFORM_OWNER_ID = 'platform';

/** 是否为管理员维护的平台自有号台 / API 费率（非 paofu / apikey 同步，也非供给方上架） */
export function isAdminPlatformResource(resource: {
  source?: string;
  ownerId?: string;
}): boolean {
  return resource.source === 'platform' && (resource.ownerId === PLATFORM_OWNER_ID || !resource.ownerId);
}

/** 外部同步目录项：仅 paofu 号台与 apikey API 费率 */
export function isExternalSyncedResource(resource: { source?: string }): boolean {
  return resource.source === 'paofu' || resource.source === 'apikey';
}

export interface ResourceQuote {
  label: string;
  amount: number;
  unit: string;
  note?: string;
  trend?: 'up' | 'down';
}

export interface Resource {
  id: string;
  kind: ResourceKind;
  source: 'paofu' | 'apikey' | 'platform';
  sourceLabel: string;
  sourceUrl: string;
  name: string;
  subtitle: string;
  provider: string;
  channel: string;
  channelCode: string;
  category: ResourceCategory;
  quotes: ResourceQuote[];
  sortPrice: number;
  priceUnit: string;
  status: ResourceStatus;
  settle: string;
  types: string[];
  models: string[];
  packages: string[];
  description: string;
  updatedAt: string;
  updatedLabel: string;
  icon: string;
  minQuote?: number;
  maxQuote?: number;
  referenceRate?: number;
  channelKey?: string;
  platformUrl?: string;
  officialUrl?: string;
  ownerId?: string;
  ownerName?: string;
  tags: string[];
  /** 管理员分配的评级标签 id 列表；对应 AppState.ratingTags */
  ratingTagIds?: string[];
  views?: number;
  favoriteCount?: number;
  credentialFingerprint?: string;
  createdAt?: string;
}

export const CHANNEL_ICON: Record<string, string> = {
  Claude: '/assets/platforms/claude.svg',
  Gemini: '/assets/platforms/gemini.png',
  OpenAI: '/assets/platforms/openai.svg',
  Grok: '/assets/platforms/xai.svg',
  Kimi: '/assets/platforms/kimi.svg',
  GLM: '/assets/platforms/azure.svg',
};

export const CATEGORY_LABEL: Record<ResourceCategory, string> = {
  station: '跑付号台',
  direct: '直接服务商',
  cloud: '云平台',
  partner: '合作网关',
  api: 'API 平台',
};

export const STATUS_LABEL: Record<ResourceStatus, string> = {
  collecting: '收量中',
  open: '开放报价',
  review: '审核中',
  paused: '已暂停',
};

export const STATUS_TONE: Record<ResourceStatus, string> = {
  collecting: 'success',
  open: 'info',
  review: 'warning',
  paused: 'muted',
};

export const CHANNEL_FILTERS = ['全部', 'Claude', 'Gemini', 'OpenAI', 'Grok', 'Kimi', 'GLM'];

type StationSeed = {
  id: string;
  sourceId: string;
  name: string;
  channel: 'Claude' | 'Gemini';
  provider: string;
  quotes: ResourceQuote[];
  models: string[];
  packages: string[];
  updatedLabel: string;
  updatedAt: string;
  description: string;
  platformUrl?: string;
  ownerId?: string;
  ownerName?: string;
  views: number;
  favoriteCount: number;
};

const stations: StationSeed[] = [
  {
    id: 'station-gemini-g1',
    sourceId: '7e73aec1-c1cd-4cda-9ef0-22cae3ad9379',
    name: 'Gemini-G1',
    channel: 'Gemini',
    provider: 'Gemini 号台',
    quotes: [
      { label: '保量 5W 额度', amount: 2.4, unit: '/ 刀' },
      { label: '不保量', amount: 2.3, unit: '/ 刀' },
    ],
    models: ['全模型'],
    packages: ['pro', 'ultra'],
    updatedLabel: '2026/12/14 10:36',
    updatedAt: '2026-12-14T10:36:00+08:00',
    description:
      '公开收量中的 Gemini 号台，支持 Coding 与蒸馏场景，报价分为「保量 5W 额度」和「不保量」两档。适合有稳定号源、希望长期合作的供给方。',
    platformUrl: 'https://gm.agentdata.vip/supplier/children',
    ownerId: 'u_lz',
    ownerName: '林舟',
    views: 328,
    favoriteCount: 26,
  },
  {
    id: 'station-gemini-liangxu',
    sourceId: 'a0eed2f1-9f16-4330-8f97-755997cd49e4',
    name: 'Gemini-量序',
    channel: 'Gemini',
    provider: 'Gemini 号台',
    quotes: [{ label: '全模型', amount: 2.2, unit: '/ 刀', trend: 'up' }],
    models: ['Gemini 全模型'],
    packages: ['ultra'],
    updatedLabel: '2026/12/12 10:24',
    updatedAt: '2026-12-12T10:24:00+08:00',
    description:
      'Gemini 全模型收购号台，当前仅接受 ultra 套餐，适合具备稳定 Gemini 额度的合作方。报价变动会实时同步，合作前请以详情页最新信息为准。',
    ownerId: 'u_demo',
    ownerName: '周予安',
    views: 214,
    favoriteCount: 18,
  },
  {
    id: 'station-gemini-never',
    sourceId: '9317cce0-b393-4a5d-80fc-f905d569a4ef',
    name: 'Gemini-Never',
    channel: 'Gemini',
    provider: 'Gemini 号台',
    quotes: [{ label: '全模型', amount: 2.3, unit: '/ 刀' }],
    models: ['全模型'],
    packages: ['pro', 'ultra'],
    updatedLabel: '2026/12/12 23:51',
    updatedAt: '2026-12-12T23:51:00+08:00',
    description:
      '面向 Gemini pro / ultra 套餐的全模型收购号台，支持 Coding 与蒸馏。号台信息更新频繁，建议合作前先确认数量与结算安排。',
    ownerId: 'u_lz',
    ownerName: '林舟',
    views: 187,
    favoriteCount: 12,
  },
  {
    id: 'station-gemini-jingheng',
    sourceId: 'ee13bd7b-9adf-430a-ac70-6215ce39f712',
    name: 'Gemini-镜衡',
    channel: 'Gemini',
    provider: 'Gemini 号台',
    quotes: [{ label: '全模型', amount: 1.6, unit: '/ 刀' }],
    models: ['Gemini 全模型'],
    packages: ['pro', 'ultra'],
    updatedLabel: '2026/12/12 10:24',
    updatedAt: '2026-12-12T10:24:00+08:00',
    description:
      'Gemini 全模型收量号台，覆盖 pro / ultra 套餐，当前报价在同类号台中更有竞争力。适合有长期号源、追求稳定出货的合作方。',
    ownerId: 'u_szy',
    ownerName: '沈知远',
    views: 203,
    favoriteCount: 15,
  },
  {
    id: 'station-claude-supper',
    sourceId: 'ff62cf8e-6787-44bf-9cf9-3798c766ed35',
    name: 'Claude-supper',
    channel: 'Claude',
    provider: 'Claude 号台',
    quotes: [{ label: 'OP', amount: 3.5, unit: '/ 刀', trend: 'up' }],
    models: ['OP'],
    packages: ['5x', '20x', 'pro'],
    updatedLabel: '2026/12/12 10:25',
    updatedAt: '2026-12-12T10:25:00+08:00',
    description:
      'Claude OP 模型收购号台，接收 5x、20x、pro 套餐，支持 Coding 与蒸馏。报价带有上行提示，适合中高等级 Claude 订阅号源。',
    ownerId: 'u_szy',
    ownerName: '沈知远',
    views: 256,
    favoriteCount: 21,
  },
  {
    id: 'station-claude-lightning',
    sourceId: '368873d0-9f6c-4ee0-9705-cc5e11b43f4c',
    name: 'Claude-闪电',
    channel: 'Claude',
    provider: 'Claude 号台',
    quotes: [{ label: 'OP', amount: 2.8, unit: '/ 刀' }],
    models: ['OP'],
    packages: ['pro', 'team', '5x', '20x'],
    updatedLabel: '2026/12/12 10:25',
    updatedAt: '2026-12-12T10:25:00+08:00',
    description:
      'Claude 号台，支持 OP 模型与 pro、team、5x、20x 多种套餐，收购范围较广。支持 Coding / 蒸馏业务，随时结算。',
    ownerId: 'u_gqh',
    ownerName: '顾清和',
    views: 231,
    favoriteCount: 17,
  },
  {
    id: 'station-claude-rix',
    sourceId: '6950fcfe-d35f-4c97-8c9b-ecd05d2b469d',
    name: 'Claude-Rix',
    channel: 'Claude',
    provider: 'Claude 号台',
    quotes: [{ label: 'OP', amount: 2.9, unit: '/ 刀' }],
    models: ['OP'],
    packages: ['pro', 'team', '5x', '20x'],
    updatedLabel: '2026/12/12 10:25',
    updatedAt: '2026-12-12T10:25:00+08:00',
    description:
      'Claude OP 号台，适配 pro / team / 5x / 20x 套餐，支持 Coding 与蒸馏。报价与 Claude-闪电接近，可根据号型与数量进一步确认。',
    ownerId: 'u_gqh',
    ownerName: '顾清和',
    views: 196,
    favoriteCount: 11,
  },
  {
    id: 'station-claude-tmdapi',
    sourceId: '5c5818cc-1bf2-4642-b8a7-23b75a14daf8',
    name: 'Claude-Tmdapi',
    channel: 'Claude',
    provider: 'Claude 号台',
    quotes: [
      { label: 'OP', amount: 3.8, unit: '/ 刀' },
      { label: 'F5', amount: 4.3, unit: '/ 刀' },
    ],
    models: ['OP', 'F5'],
    packages: ['team', '5x', '20x'],
    updatedLabel: '2026/12/12 10:24',
    updatedAt: '2026-12-12T10:24:00+08:00',
    description:
      'Claude 高等级号台，同时收购 OP 与 F5 模型，支持 team / 5x / 20x 套餐，报价在公开号台中较高。适合 F5、team 等高等级号源。',
    ownerId: 'u_gqh',
    ownerName: '顾清和',
    views: 342,
    favoriteCount: 38,
  },
];

type ApiChannel = {
  code: string;
  name: string;
  official_url: string;
  price: string;
  quote_mode: string;
  minimum_quote: string;
  maximum_quote: string;
};

type RateMeta = Record<string, { category: string; icon: string | null; provider: string }>;

const meta = rateMeta as RateMeta;
const API_FALLBACK_ICON: Record<string, string> = {
  'claude-vercel': '/assets/platforms/vercel.svg',
  'gemini-openrouter': '/assets/platforms/openrouter.svg',
  'gemini-ultra-plan': '/assets/platforms/gemini.png',
  'gemini-vercel': '/assets/platforms/vercel.svg',
  'gpt-openrouter': '/assets/platforms/openrouter.svg',
  'gpt-vercel': '/assets/platforms/vercel.svg',
};

const channelOfCode = (code: string) => {
  if (code.startsWith('claude')) return 'Claude';
  if (code.startsWith('gemini')) return 'Gemini';
  if (code.startsWith('gpt')) return 'OpenAI';
  if (code.startsWith('grok')) return 'Grok';
  if (code.startsWith('kimi')) return 'Kimi';
  return 'GLM';
};

const modelOfCode = (code: string) => {
  if (code.startsWith('claude')) return 'Claude 全模型';
  if (code.startsWith('gemini')) return 'Gemini 全模型';
  if (code.startsWith('gpt')) return 'GPT 全模型';
  if (code.startsWith('grok')) return 'Grok';
  if (code.startsWith('kimi')) return 'Kimi';
  return 'GLM';
};

const apiResources: Resource[] = (apiHome.channels as ApiChannel[]).map((ch, index) => {
  const m = meta[ch.code];
  const channel = channelOfCode(ch.code);
  const category = (m?.category || 'api') as ResourceCategory;
  const icon =
    (m?.icon ? `/assets${m.icon}` : API_FALLBACK_ICON[ch.code]) || CHANNEL_ICON[channel];
  const price = Number(ch.price);
  const minQuote = Number(ch.minimum_quote);
  const maxQuote = Number(ch.maximum_quote);
  const providerName = m?.provider || ch.name;
  const typeLabel = CATEGORY_LABEL[category];
  const desc =
    `面向 API 额度供应商的公开收购通道，当前平台参考费率为 ${price.toFixed(6)} USDT / $1 已接受用量，` +
    `允许的自定义报价区间为 ${minQuote.toFixed(6)} – ${maxQuote.toFixed(6)}。` +
    `收益按有效用量 × 锁定费率计算，通过 TRON（TRC20）以 USDT 结算。仅接收您拥有或获授权提供的合规资源。`;
  return {
    id: `api-${ch.code}`,
    kind: 'api',
    source: 'apikey',
    sourceLabel: 'APIKEY · 供应商市场',
    sourceUrl: 'https://www.apikey.im/',
    name: providerName,
    subtitle: `${typeLabel} · API 额度`,
    provider: providerName,
    channel,
    channelCode: channel.toLowerCase(),
    channelKey: ch.code,
    category,
    quotes: [{ label: '平台参考费率', amount: price, unit: 'USDT / $1 用量' }],
    sortPrice: price,
    priceUnit: 'USDT / $1 用量',
    status: 'open',
    settle: 'T+1 对账 · USDT TRC20',
    types: ['API 额度'],
    models: [modelOfCode(ch.code)],
    packages: [providerName],
    description: desc,
    updatedAt: '2026-12-15T08:55:00+08:00',
    updatedLabel: '2026/12/15 08:55',
    icon,
    minQuote,
    maxQuote,
    referenceRate: price,
    officialUrl: ch.official_url,
    ownerId: ch.code === 'gpt-openai' || ch.code === 'kimi-openrouter' ? 'u_demo' : undefined,
    ownerName: ch.code === 'gpt-openai' || ch.code === 'kimi-openrouter' ? '周予安' : undefined,
    tags: [typeLabel, modelOfCode(ch.code), 'USDT 结算'],
    views: 160 + ((index * 37) % 210),
    favoriteCount: 8 + ((index * 11) % 29),
  };
});

const stationResources: Resource[] = stations.map((s) => {
  const channelCode = s.channel.toLowerCase();
  return {
    id: s.id,
    kind: 'station',
    source: 'paofu',
    sourceLabel: '跑付平台 · 公开号台',
    sourceUrl: `https://paofu.one/stations/${s.sourceId}`,
    name: s.name,
    subtitle: `${s.channel} 号台 · ${s.quotes.length > 1 ? '多档报价' : '公开报价'}`,
    provider: s.provider,
    channel: s.channel,
    channelCode,
    category: 'station',
    quotes: s.quotes,
    sortPrice: Math.min(...s.quotes.map((q) => q.amount)),
    priceUnit: '/ 刀',
    status: 'collecting',
    settle: '随时结算',
    types: ['Coding', '蒸馏'],
    models: s.models,
    packages: s.packages,
    description: s.description,
    updatedAt: s.updatedAt,
    updatedLabel: s.updatedLabel,
    icon: CHANNEL_ICON[s.channel],
    platformUrl: s.platformUrl,
    ownerId: s.ownerId,
    ownerName: s.ownerName,
    tags: [s.channel, ...s.packages.slice(0, 2), '随时结算'],
    views: s.views,
    favoriteCount: s.favoriteCount,
  };
});

export const BASE_RESOURCES: Resource[] = [...stationResources, ...apiResources];

export const API_CHANNELS = apiResources;

export const RESOURCE_COUNTS = {
  stations: stationResources.length,
  apiChannels: apiResources.length,
  total: stationResources.length + apiResources.length,
};

/**
 * API 渠道费率：优先使用应用状态（来自数据库 /api/state 的 resources）中的 API 渠道，
 * 保持打包时的渠道顺序，数据库新增的渠道排在后面。
 * 仅当状态里没有任何 API 渠道时，才回退到打包的静态 API_CHANNELS。
 */
export const selectApiChannels = (resources: Resource[] | undefined | null): Resource[] => {
  const fromState = Array.isArray(resources)
    ? resources.filter(
        (r) => r && r.kind === 'api' && r.status !== 'review' && r.status !== 'paused',
      )
    : [];
  if (fromState.length === 0) return API_CHANNELS;
  const order = new Map(API_CHANNELS.map((r, i) => [r.channelKey ?? r.id, i]));
  const rank = (r: Resource) => order.get(r.channelKey ?? r.id) ?? Number.MAX_SAFE_INTEGER;
  return fromState
    .map((r, i) => ({ r, i }))
    .sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i)
    .map((x) => x.r);
};

export const RATE_CATEGORY_FILTERS: { key: ResourceCategory | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'direct', label: '直接服务商' },
  { key: 'cloud', label: '云平台' },
  { key: 'partner', label: '合作网关' },
  { key: 'api', label: 'API 平台' },
];

export const getResourceById = (resources: Resource[], id: string) =>
  resources.find((r) => r.id === id);
