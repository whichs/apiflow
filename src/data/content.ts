export interface Announcement {
  id: string;
  date: string;
  title: string;
  body: string;
}

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-1',
    date: '2026-12-14',
    title: '号台与 API 额度统一上架',
    body:
      '平台已完成跑付号台目录与 API 额度供应商市场的统一整合。现在，您可以在同一个前台浏览、筛选、询价和上架两类资源，并通过个人中心统一查看合作记录、收益明细与结算状态。\n\n号台资源保留公开报价与收量状态，API 额度资源展示平台参考费率与允许报价区间。所有报价与状态均以详情页最新展示为准。',
  },
  {
    id: 'ann-2',
    date: '2026-12-15',
    title: 'API 额度报价区间更新',
    body:
      '本期共开放 26 个 API 额度渠道，覆盖 Anthropic、OpenAI、Google、AWS、Azure、xAI、Kimi 等上游。供应商可在各渠道允许区间内自定义报价。\n\n报价调整立即生效，但仅对调整后新提交的资源生效；已上架资源保持原锁定费率。请以 API 费率页和上架页展示的区间为准。',
  },
];

export interface FaqItem {
  id: string;
  category: 'market' | 'supplier' | 'settlement' | 'referral' | 'security';
  question: string;
  answer: string;
  source?: string;
}

export const FAQ_CATEGORIES: { key: FaqItem['category']; label: string }[] = [
  { key: 'market', label: '号台市场' },
  { key: 'supplier', label: '供给方' },
  { key: 'settlement', label: '收益与结算' },
  { key: 'referral', label: '推荐与代理' },
  { key: 'security', label: '安全与合规' },
];

export const FAQS: FaqItem[] = [
  {
    id: 'faq-price',
    category: 'market',
    question: '报价应该怎么看？',
    answer:
      '每张资源卡片都会列出报价及单位。同一号台有多档报价时会分别展示，例如「保量」与「不保量」；API 额度展示的是 1 美元已接受用量对应的 USDT 平台参考费率，具体以资源详情页为准。',
    source: '跑付平台',
  },
  {
    id: 'faq-fit',
    category: 'market',
    question: '怎么判断号台是否适合？',
    answer:
      '先核对渠道、业务类型（Coding / 蒸馏）、模型标签和套餐信息，再结合报价与收量状态判断。具体信息以号台详情为准；如需进一步确认，可直接发起合作或通过 Telegram 联系。',
    source: '跑付平台',
  },
  {
    id: 'faq-info',
    category: 'market',
    question: '发起合作时需要提供哪些信息？',
    answer:
      '请提供资源类型、渠道、号型 / 模型、数量和期望报价，并留下备注。平台会把询价信息同步给供给方；沟通完成后，双方再确认后续安排。',
    source: '需求规格说明书 UC-03',
  },
  {
    id: 'faq-latest',
    category: 'market',
    question: '怎么确认信息是否最新？',
    answer:
      '资源详情页会展示业务信息更新时间。报价、收量状态和允许报价区间可能随上游政策调整，联系与合作前请以页面当前展示为准。',
    source: '跑付平台',
  },
  {
    id: 'faq-eligible',
    category: 'supplier',
    question: '哪些资源可以上架？',
    answer:
      '目前支持跑付号台和 API 额度两类资源。API 渠道覆盖 Anthropic、OpenAI、Google、AWS、Azure、xAI、Kimi、GLM 等 26 个公开通道。您只能提交自己拥有、控制或已获得明确授权提供的资源，并需遵守适用的上游服务条款及法律法规。',
    source: 'APIKEY · 供应商市场',
  },
  {
    id: 'faq-submit',
    category: 'supplier',
    question: '上架后会发生什么？',
    answer:
      '资料完整且通过自动校验的资源会直接上架（API 额度进入「开放报价」，号台进入「收量中」）。如填写了官网地址等补充信息，或系统识别到需要人工复核的情况，资源会进入「审核中」。审核结果会通过通知中心告知。',
    source: '需求规格说明书 UC-02',
  },
  {
    id: 'faq-change-price',
    category: 'supplier',
    question: '报价调整如何生效？',
    answer:
      '报价变更立即生效，但仅对新提交的资源生效；已上架资源保持原有锁定费率。新报价必须在渠道允许区间内，否则保存时会提示调整。',
    source: 'APIKEY · 供应商市场',
  },
  {
    id: 'faq-earnings-formula',
    category: 'settlement',
    question: '收益如何计算？',
    answer:
      '供应商收益 = 已接受的有效用量 × 该资源锁定的供应费率。仅提交资源不会产生收益，必须产生有效使用后才会计入。您的供应费率、账号速率限制和模型需求都会影响消耗速度。',
    source: 'APIKEY · 供应商市场',
  },
  {
    id: 'faq-settlement',
    category: 'settlement',
    question: '结算如何支付，何时到账？',
    answer:
      '结算资产为 USDT，网络为 TRON（TRC20）。提交提现申请后，不超过 5,000 USDT 的金额自动处理；超过 5,000 USDT 的金额将在 6 小时内人工处理。请在账户设置中确认收款钱包地址无误。',
    source: 'APIKEY · 供应商市场',
  },
  {
    id: 'faq-settlement-view',
    category: 'settlement',
    question: '在哪里查看收益与提现记录？',
    answer:
      '登录后进入「个人中心 → 收益结算」，可查看待结算、已结算和本月收益，按时间筛选使用明细，并查看提现申请的处理进度。提现前请核对 USDT TRC20 钱包地址。',
    source: '需求规格说明书 UC-04',
  },
  {
    id: 'faq-referral',
    category: 'referral',
    question: '推荐奖励怎么计算？',
    answer:
      '每位受邀供应商的有效收益先按 10% 计奖，单个受邀供应商的初始奖励上限为 100 USDT。累计推荐奖励达到 1,000 USDT 后，解锁 5% 的超额奖励比例，适用于单个受邀供应商初始额度以外的新增有效收益。',
    source: 'APIKEY · 推荐奖励规则',
  },
  {
    id: 'faq-invite',
    category: 'referral',
    question: '如何邀请其他供给方？',
    answer:
      '在「个人中心 → 推荐中心」复制您的专属邀请链接，受邀用户通过链接或邀请码注册并产生有效使用后，您可以在推荐中心查看奖励并申请提现。推荐奖励同样通过 USDT（TRC20）结算。',
    source: '需求规格说明书 UC-05',
  },
  {
    id: 'faq-agent',
    category: 'referral',
    question: '谁可以申请成为代理 / Reseller？',
    answer:
      '在平台通过供应资源累计获得 10,000 USDT 收益的直营供给方，可以提交代理申请。代理可获得独立站点、自定义费率和客户管理能力；日常客户支持由代理负责，结算与技术支持由平台协同处理。',
    source: 'APIKEY · 代理计划',
  },
  {
    id: 'faq-credential',
    category: 'security',
    question: '提交的资源凭证安全吗？',
    answer:
      '凭证仅用于授权与有效性校验，传输过程加密。本演示前台不会保存凭证原文，只保留不可逆的 SHA-256 指纹用于核验。真实生产环境需对接独立的密钥托管与网关服务，并建立完整操作日志与二次验证机制。',
    source: '需求规格说明书 5. 非功能需求',
  },
  {
    id: 'faq-gateway',
    category: 'security',
    question: '平台是否提供模型调用网关？',
    answer:
      '本系统是统一的 AI 资源交易前台，覆盖资源展示、上架管理、匹配对接、使用跟踪、收益结算与推荐体系。实际的模型调用网关、结算引擎与密钥调度由独立后端系统对接。',
    source: '需求规格说明书 1.3 范围',
  },
  {
    id: 'faq-risk',
    category: 'security',
    question: '交易有哪些风险需要注意？',
    answer:
      'AI 资源价格受上游政策、额度和模型需求影响而波动；数字资产结算存在链上确认与钱包操作风险。请只与可核验身份的合作方交易，保留沟通与结算记录，切勿提交盗用、非法获取或违反上游服务条款的凭证。平台不构成投资建议。',
    source: '需求规格说明书 5. 合规',
  },
  {
    id: 'faq-report',
    category: 'security',
    question: '发现违规资源怎么办？',
    answer:
      '如发现虚假报价、盗用凭证、侵权或其它违规内容，请通过页脚的官方联系渠道反馈，并附上资源名称与页面链接。平台会按规则进行核查、下架与必要的风控处理。',
    source: '需求规格说明书 2.2 管理员职责',
  },
];

export interface WorkflowStep {
  index: string;
  title: string;
  body: string;
  image?: string;
  tone: 'blue' | 'teal' | 'amber' | 'violet';
}

export const SUPPLY_STEPS: WorkflowStep[] = [
  {
    index: '01',
    title: '创建供给方账户',
    body: '使用邮箱或手机号注册，绑定 Telegram 与 USDT TRC20 钱包，建立统一的供给方档案。',
    image: '/assets/illustrations/01-account.webp',
    tone: 'blue',
  },
  {
    index: '02',
    title: '选择类型并提交资源',
    body: '选择号台或 API 额度渠道，填写报价、结算方式与说明，并提交经加密校验的资源凭证。',
    image: '/assets/illustrations/02-resources.webp',
    tone: 'teal',
  },
  {
    index: '03',
    title: '按区间设定报价',
    body: '参考公开费率与允许区间设定有竞争力的报价；调价只对之后提交的资源生效。',
    image: '/assets/illustrations/03-rate.webp',
    tone: 'amber',
  },
  {
    index: '04',
    title: '跟踪用量与结算',
    body: '按有效用量 × 锁定费率计算收益，随时查看明细并申请 USDT（TRC20）提现。',
    image: '/assets/illustrations/04-earnings.webp',
    tone: 'violet',
  },
];

export const DEMAND_STEPS = [
  {
    index: '01',
    title: '筛选并对齐需求',
    body: '按渠道、类型、报价区间与状态筛选，核对模型、套餐和号型要求。',
  },
  {
    index: '02',
    title: '发起合作或询价',
    body: '填写数量与备注，系统生成合作申请并通知供给方；也可跳转 Telegram 预填咨询。',
  },
  {
    index: '03',
    title: '跟进对接与使用',
    body: '在个人中心查看合作状态与使用记录，双方确认后按约定完成后续流程。',
  },
];

export const RISK_NOTICE =
  '本平台为 AI 资源信息展示与交易对接前台，不提供模型调用网关，也不构成投资建议。数字资产与 AI 资源交易存在价格波动、上游政策变化与履约风险；请核验资源授权与对方身份，切勿提交盗用、非法获取或违反上游服务条款的凭证。';

export const SOURCE_LINKS = {
  paofu: 'https://paofu.one/',
  apikey: 'https://www.apikey.im/',
  paofuTelegram: 'https://t.me/ccpaofu',
  paofuSupport: 'https://t.me/zhizhishushu',
  apikeyTelegram: 'https://t.me/apikey_official_new',
  apikeySupport: 'https://t.me/apikey_official',
  apikeyX: 'https://x.com/apikey_official',
};
