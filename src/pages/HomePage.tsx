import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CircleDollarSign,
  FileSearch,
  Gift,
  Layers3,
  LineChart,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { DEMAND_STEPS, SOURCE_LINKS, SUPPLY_STEPS } from '../data/content';
import {
  fillRulePlaceholders,
  ruleTexts,
  selectAnnouncements,
  selectFaqs,
  selectRules,
} from '../lib/siteContent';
import {
  selectApiChannels,
  RESOURCE_COUNTS,
} from '../data/resources';
import { formatRate, cn } from '../lib/format';
import { useApp } from '../lib/store';
import { translateText } from '../i18n/translate';
import { useLanguage } from '../i18n/LanguageProvider';
import { Modal } from '../components/Modal';
import { PlatformConstellation } from '../components/PlatformConstellation';
import { PlatformIcon } from '../components/PlatformIcon';
import { ResourceCard } from '../components/ResourceCard';

const HERO_POINTS = [
  '公开报价',
  '可报区间透明',
  'USDT · TRC20 结算',
  '全流程记录可查',
];

const FEATURE_ITEMS = [
  {
    icon: Layers3,
    title: '两类资源，一站聚合',
    text: '跑付号台与 API 额度统一展示、统一筛选。',
  },
  {
    icon: LineChart,
    title: '报价透明，区间可见',
    text: '平台参考费率与可报区间同步呈现。',
  },
  {
    icon: FileSearch,
    title: '合作留痕，进度可查',
    text: '询价、确认、用量与结算记录集中管理。',
  },
  {
    icon: Wallet,
    title: 'USDT 结算，随时提现',
    text: '锚定 TRON（TRC20）网络，进度清晰。',
  },
];

const FEATURED_IDS = [
  'station-gemini-liangxu',
  'api-claude-anthropic',
  'station-claude-tmdapi',
  'api-gpt-openai',
  'station-gemini-g1',
  'api-gemini-google-aistudio',
];

const RATE_PREVIEW_CODES = [
  'claude-anthropic',
  'gemini-google-vertex',
  'gpt-openai',
  'kimi-fireworks',
];

const HERO_PLATFORM_ICONS = [
  '/assets/platforms/claude.svg',
  '/assets/platforms/gemini.png',
  '/assets/platforms/openai.svg',
  '/assets/platforms/aws-color.svg',
  '/assets/platforms/azure.svg',
  '/assets/platforms/kimi.svg',
  '/assets/platforms/xai.svg',
];

export function HomePage() {
  const { state } = useApp();
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [announcementIndex, setAnnouncementIndex] = useState(0);

  const featured = FEATURED_IDS.map((id) => state.resources.find((r) => r.id === id)).filter(
    Boolean,
  ) as typeof state.resources;
  const featuredResources = featured.length >= 3 ? featured : state.resources.slice(0, 6);
  // 首页费率预览来自应用状态（数据库 /api/state），状态中没有 API 渠道时回退到静态数据
  const apiChannels = useMemo(() => selectApiChannels(state.resources), [state.resources]);
  const previewRates = RATE_PREVIEW_CODES.map((code) =>
    apiChannels.find((r) => r.channelKey === code),
  ).filter(Boolean) as typeof apiChannels;
  // 公告、常见问题、规则数字来自应用状态（数据库 /api/state），缺失时退回静态内容
  const announcements = selectAnnouncements(state);
  const faqs = selectFaqs(state).map((item) => ({
    ...item,
    answer: fillRulePlaceholders(item.answer, selectRules(state)),
  }));
  const rules = selectRules(state);
  const rt = ruleTexts(rules);
  const safeAnnouncementIndex = Math.min(announcementIndex, announcements.length - 1);
  const currentAnnouncement = announcements[safeAnnouncementIndex];
  const { language } = useLanguage();

  return (
    <>
      <section className="home-hero">
        <div className="hero-backdrop" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="hero-eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              {language !== 'en' && (
                <>
                  {translateText('统一 AI 资源交易前台')}
                  <span className="eyebrow-divider" aria-hidden="true" />
                </>
              )}
              UNIFIED AI RESOURCE EXCHANGE
            </p>
            <h1>
              {translateText('让每一份 AI 资源，')}
              <br />
              <span>{translateText('找到最合适的价格。')}</span>
            </h1>
            <p className="hero-lead">
              聚合跑付号台公开报价与 API 额度供应商市场。在一个前台完成浏览、询价、上架、收益结算与推荐分润，让供给方与需求方更快对齐。
            </p>
            <ul className="hero-points" aria-label="平台特点">
              {HERO_POINTS.map((point) => (
                <li key={point}>
                  <Check size={15} aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="hero-actions">
              <Link to="/market" className="btn btn-primary btn-large">
                浏览号台市场
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link to="/supplier/list" className="btn btn-teal btn-large">
                <Sparkles size={17} aria-hidden="true" />
                上架我的资源
              </Link>
              <Link to="/rates" className="hero-text-link">
                查看公开费率
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="hero-meta-row">
              <div className="hero-meta-stat">
                <strong>{RESOURCE_COUNTS.stations}</strong>
                <span>个公开号台</span>
              </div>
              <div className="hero-meta-stat">
                <strong>{RESOURCE_COUNTS.apiChannels}</strong>
                <span>个 API 渠道</span>
              </div>
              <div className="hero-meta-stat">
                <strong>24H</strong>
                <span>号台随时结算</span>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <PlatformConstellation />
            <div className="hero-platform-strip" aria-label="已接入的 AI 渠道">
              <span>已连接渠道</span>
              <div className="icon-row">
                {HERO_PLATFORM_ICONS.map((icon, index) => (
                  <span className="icon-chip" key={icon} style={{ zIndex: 10 - index }}>
                    <PlatformIcon src={icon} alt="AI 渠道" size={19} />
                  </span>
                ))}
              </div>
              <Link to="/rates" className="icon-strip-link" aria-label="查看全部渠道费率">
                <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
        </div>

        <div className="container">
          <div className="hero-feature-strip" role="list">
            {FEATURE_ITEMS.map(({ icon: Icon, title, text }) => (
              <div className="hero-feature" role="listitem" key={title}>
                <span className="hero-feature-icon" aria-hidden="true">
                  <Icon size={21} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <span>{text}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="container">
        <aside className="announcement-strip" aria-label="站点公告">
          <span className="announcement-label">公告</span>
          <p>
            {announcements[0].title}
            <span className="announcement-dot" aria-hidden="true">
              ·
            </span>
            共 {announcements.length} 条公告，点击逐条阅读
          </p>
          <button
            type="button"
            className="btn btn-ghost btn-small announcement-btn"
            onClick={() => {
              setAnnouncementIndex(0);
              setAnnouncementOpen(true);
            }}
          >
            阅读公告
            <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        </aside>
      </div>

      <section className="section section--dual">
        <div className="container">
          <div className="section-heading section-heading--split">
            <div>
              <p className="section-kicker">一个前台 · 两种资源</p>
              <h2>供给与需求，在这里对齐</h2>
            </div>
            <p className="section-desc">
              从跑付号台到 API 额度，资源被放进同一套结构：公开报价、状态、更新时间与合作入口，减少来回确认。
            </p>
          </div>

          <div className="dual-grid">
            <article className="dual-card dual-card--station">
              <div className="dual-card-head">
                <span className="dual-icon">
                  <Layers3 size={23} aria-hidden="true" />
                </span>
                <span className="dual-count">{RESOURCE_COUNTS.stations} 个公开号台</span>
              </div>
              <h3>找跑付号台</h3>
              <p>
                聚合 Coding、蒸馏等业务场景的公开号台报价，按渠道、模型与套餐核对适配后，直接发起合作。
              </p>
              <ul className="dual-points">
                <li>
                  <BadgeCheck size={16} aria-hidden="true" />
                  支持 Gemini、Claude 等渠道
                </li>
                <li>
                  <BadgeCheck size={16} aria-hidden="true" />
                  保量 / 不保量多档报价展示
                </li>
                <li>
                  <BadgeCheck size={16} aria-hidden="true" />
                  24H 随时结算与状态同步
                </li>
              </ul>
              <div className="dual-quote-chips" aria-hidden="true">
                <span>
                  Gemini-G1 <strong>2.4 / 刀</strong>
                </span>
                <span>
                  Claude-Tmdapi <strong>4.3 / 刀</strong>
                </span>
              </div>
              <Link to="/market?type=station" className="btn btn-primary dual-cta">
                浏览跑付号台
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>

            <article className="dual-card dual-card--api">
              <div className="dual-card-head">
                <span className="dual-icon dual-icon--teal">
                  <CircleDollarSign size={23} aria-hidden="true" />
                </span>
                <span className="dual-count">{RESOURCE_COUNTS.apiChannels} 个 API 渠道</span>
              </div>
              <h3>出售 API 额度</h3>
              <p>
                按 $1 已接受用量比较平台参考费率与允许报价区间，向符合条件的 API 资源供应商采购额度。
              </p>
              <ul className="dual-points">
                <li>
                  <BadgeCheck size={16} aria-hidden="true" />
                  Anthropic、OpenAI、Google、AWS、Azure 等
                </li>
                <li>
                  <BadgeCheck size={16} aria-hidden="true" />
                  平台参考费率 + 供应商可报区间
                </li>
                <li>
                  <BadgeCheck size={16} aria-hidden="true" />
                  有效用量 × 锁定费率，USDT 结算
                </li>
              </ul>
              <div className="dual-platform-row" aria-hidden="true">
                {HERO_PLATFORM_ICONS.slice(0, 6).map((icon) => (
                  <span key={icon}>
                    <PlatformIcon src={icon} alt="AI 渠道" size={20} />
                  </span>
                ))}
                <small>+20</small>
              </div>
              <Link to="/market?type=api" className="btn btn-teal dual-cta">
                浏览 API 额度
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>
          </div>
        </div>
      </section>

      <section className="section section--market-preview">
        <div className="container">
          <div className="section-heading section-heading--row">
            <div>
              <p className="section-kicker">公开资源与当前报价</p>
              <h2>正在收量与合作中的资源</h2>
            </div>
            <Link to="/market" className="section-link">
              查看全部 {RESOURCE_COUNTS.total} 个资源
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="resource-grid">
            {featuredResources.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        </div>
      </section>

      <section className="section section--workflow">
        <div className="container">
          <div className="section-heading section-heading--split">
            <div>
              <p className="section-kicker">清晰的供给流程</p>
              <h2>从资源到结算，四步完成</h2>
            </div>
            <div className="section-desc section-desc--with-link">
              <p>选择渠道和报价，提交合规资源，在个人中心查看有效用量、明细与结算进度。</p>
              <Link to="/how-it-works" className="section-link">
                查看完整合作流程
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="workflow-grid">
            {SUPPLY_STEPS.map((step) => (
              <article className={cn('workflow-card', `workflow-card--${step.tone}`)} key={step.index}>
                <div className="workflow-art">
                  <span className="workflow-index">{step.index}</span>
                  <img src={step.image} alt="" />
                </div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>

          <div className="demand-strip">
            <span className="demand-strip-label">需求方流程</span>
            <div className="demand-steps">
              {DEMAND_STEPS.map((step) => (
                <div key={step.index} className="demand-step">
                  <span>{step.index}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <small>{step.body}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section section--rates-preview">
        <div className="container">
          <div className="rates-preview-grid">
            <div className="rates-preview-copy">
              <p className="section-kicker">公开 API 费率</p>
              <h2>先看清价格，再决定是否合作。</h2>
              <p>
                每个 API 渠道都展示平台参考费率与允许报价区间，每个号台都保留原始报价档位。按有效用量计算、按锁定费率结算。
              </p>
              <ul className="rates-preview-points">
                <li>
                  <Check size={16} aria-hidden="true" />
                  参考费率：USDT / $1 已接受用量
                </li>
                <li>
                  <Check size={16} aria-hidden="true" />
                  供应商可在允许区间内自定义报价
                </li>
                <li>
                  <Check size={16} aria-hidden="true" />
                  调价仅对之后提交的资源生效
                </li>
              </ul>
              <div className="rates-preview-actions">
                <Link to="/rates" className="btn btn-primary">
                  查看完整 API 费率
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/supplier/list?type=api" className="btn btn-ghost">
                  按费率上架
                </Link>
              </div>
            </div>

            <div className="rates-preview-panel">
              <div className="rates-panel-head">
                <div>
                  <span className="panel-eyebrow">API 额度 · 节选</span>
                  <strong>平台参考费率</strong>
                </div>
                <span className="panel-unit">USDT / $1 用量</span>
              </div>
              <div className="mini-rate-list">
                {previewRates.map((resource) => (
                  <div className="mini-rate-row" key={resource.id}>
                    <div className="mini-rate-provider">
                      <PlatformIcon src={resource.icon} alt={resource.channel} size={22} />
                      <div>
                        <strong>{resource.name}</strong>
                        <span>{resource.channelKey}</span>
                      </div>
                    </div>
                    <div className="mini-rate-value">
                      <strong>{formatRate(resource.referenceRate ?? resource.sortPrice)}</strong>
                      <span>
                        {formatRate(resource.minQuote ?? 0)} – {formatRate(resource.maxQuote ?? 0)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="rates-panel-foot">
                <span>共 {apiChannels.length} 个 API 渠道</span>
                <Link to="/rates" className="text-link">
                  全部费率
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--referral" id="referral">
        <div className="container">
          <div className="referral-panel">
            <div className="referral-panel-copy">
              <p className="section-kicker">推荐奖励</p>
              <h2>
                邀请供给方，
                <br />
                持续获得分润。
              </h2>
              <p className="referral-lead">
                将专属邀请链接分享给其他供给方。被邀请用户产生有效使用后，您可获得 <strong>{rt.referralInitialRate}</strong> 的推荐奖励，单个受邀供应商初始上限 <strong>{rt.referralPerInviteeCap} USDT</strong>。
              </p>
              <p className="referral-sub">
                累计推荐奖励达到 <strong>{rt.referralUnlockThreshold} USDT</strong> 后，解锁 <strong>{rt.referralContinuedRate}</strong> 的持续分润比例。
              </p>
              <div className="referral-actions">
                <Link to="/account/referrals" className="btn btn-primary">
                  <Gift size={17} aria-hidden="true" />
                  生成我的邀请链接
                </Link>
                <Link to="/help#faq-referral" className="btn btn-ghost">
                  查看奖励规则
                </Link>
              </div>
              <div className="referral-metrics">
                <div>
                  <strong>{rt.referralInitialRate}</strong>
                  <span>初始奖励比例</span>
                </div>
                <div>
                  <strong>{rt.referralPerInviteeCap} USDT</strong>
                  <span>每位受邀供应商上限</span>
                </div>
                <div>
                  <strong>{rt.referralUnlockThreshold} USDT</strong>
                  <span>累计奖励解锁门槛</span>
                </div>
                <div>
                  <strong>{rt.referralContinuedRate}</strong>
                  <span>后续持续奖励比例</span>
                </div>
              </div>
            </div>
            <div className="referral-panel-art">
              <img src="/assets/illustrations/gift.webp" alt="推荐奖励礼盒插图" />
              <div className="referral-rate-card">
                <div>
                  <span>初始奖励</span>
                  <strong>{rt.referralInitialRate}</strong>
                  <small>每位上限 {rt.referralPerInviteeCap} USDT</small>
                </div>
                <span className="referral-rate-divider" aria-hidden="true" />
                <div>
                  <span>持续奖励</span>
                  <strong>{rt.referralContinuedRate}</strong>
                  <small>累计满 {rt.referralUnlockThreshold} USDT 解锁</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      
      <section className="section section--faq-preview" id="home-faq">
        <div className="container faq-split">
          <div className="faq-intro">
            <p className="section-kicker">合作前了解</p>
            <h2>常见问题</h2>
            <p className="section-desc">
              先了解报价怎么读、凭证如何提交、收益如何结算，再按自己的情况选择合作方式。
            </p>
            <div className="faq-help-card">
              <span className="faq-help-icon" aria-hidden="true">
                <ShieldCheck size={20} />
              </span>
              <div>
                <strong>还有疑问？</strong>
                <p>查看完整帮助中心，或直接通过 Telegram 联系官方支持。</p>
              </div>
            </div>
            <Link to="/help" className="section-link">
              进入帮助中心
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className="faq-list">
            {faqs.slice(0, 6).map((item) => (
              <details className="faq-item" key={item.id}>
                <summary>
                  <span>{item.question}</span>
                  <span className="faq-plus" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--closing">
        <div className="container">
          <div className="closing-band">
            <div className="closing-bg" aria-hidden="true" />
            <div className="closing-content">
              <div>
                <p className="section-kicker closing-kicker">长期收量 · 持续合作</p>
                <h2>准备好让你的 AI 资源产生收益了吗？</h2>
                <p>
                  浏览当前号台与 API 额度报价，或直接提交你的资源。我们长期收量，支持持续合作，报价与结算规则透明。
                </p>
              </div>
              <div className="closing-actions">
                <Link to="/market" className="btn btn-primary btn-large">
                  浏览号台市场
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <Link to="/supplier/list" className="btn btn-light btn-large">
                  立即上架资源
                </Link>
              </div>
            </div>
            <div className="closing-contact">
              <span>加入前有疑问？</span>
              <a href={SOURCE_LINKS.paofuSupport} target="_blank" rel="noreferrer">
                号台合作 · Telegram
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <a href={SOURCE_LINKS.apikeySupport} target="_blank" rel="noreferrer">
                API 额度支持 · Telegram
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <Modal
        open={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
        title="平台公告"
        eyebrow="APIFLOW · AI EXCHANGE"
        size="md"
        footer={
          <div className="announcement-modal-footer">
            <button
              type="button"
              className="btn btn-ghost btn-small"
              disabled={announcementIndex === 0}
              onClick={() => setAnnouncementIndex((value) => Math.max(0, value - 1))}
            >
              上一条
            </button>
            <span className="announcement-modal-count">
              第 {safeAnnouncementIndex + 1} 条 / 共 {announcements.length} 条
            </span>
            <button
              type="button"
              className="btn btn-primary btn-small"
              disabled={safeAnnouncementIndex === announcements.length - 1}
              onClick={() =>
                setAnnouncementIndex((value) => Math.min(announcements.length - 1, value + 1))
              }
            >
              下一条
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        }
      >
        <article className="announcement-article">
          <div className="announcement-article-meta">
            <span className="announcement-date">{currentAnnouncement.date}</span>
            <span className="status-badge status-badge--info">平台公告</span>
          </div>
          <h3>{currentAnnouncement.title}</h3>
          <p>{currentAnnouncement.body}</p>
        </article>
      </Modal>
    </>
  );
}
