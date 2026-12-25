import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  CircleDollarSign,
  Copy,
  Globe2,
  Headphones,
  Info,
  Send,
  SlidersHorizontal,
  Sparkles,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import { SOURCE_LINKS } from '../data/content';
import { copyText, formatMoney, formatShortDate, cn } from '../lib/format';
import { getEarningsSummary } from '../lib/selectors';
import { ruleTexts, selectRules } from '../lib/siteContent';
import { useApp } from '../lib/store';
import { USER_ROLE_LABEL } from '../lib/types';
import { PlatformIcon } from '../components/PlatformIcon';
import { RiskNotice } from '../components/RiskNotice';
import { useToast } from '../components/Toast';

const BENEFITS = [
  { icon: Store, title: '独立站点', text: '获得专属子域名站点，集中展示你的费率与可售资源。' },
  { icon: SlidersHorizontal, title: '自定义费率', text: '在管理后台设置加价比例，灵活服务你的客户。' },
  { icon: Users, title: '客户管理', text: '你负责日常客户沟通，平台协同处理技术与结算问题。' },
  { icon: Wallet, title: '统一结算', text: '通过 TRON（TRC20）以 USDT 结算，记录清晰可查。' },
  { icon: Globe2, title: '品牌曝光', text: '平台托管的代理站点与主站系统相连，共享供给与需求。' },
  { icon: Headphones, title: '技术支持', text: '密钥校验、网关调度等技术问题由平台侧协同处理。' },
];

const SPLIT_ITEMS = [
  {
    title: '代理负责',
    icon: Users,
    items: ['日常客户沟通与需求确认', '在自己的站点设置费率与展示', '遵守上游条款与平台合规要求'],
  },
  {
    title: '平台协同',
    icon: BadgeCheck,
    items: ['USDT 结算与账单记录', '密钥校验与调度等技术支持', '风控规则与违规资源处理'],
  },
];

export function ResellerPage() {
  const { state, currentUser, applyAgent, updateResellerMarkup } = useApp();
  const toast = useToast();
  const [form, setForm] = useState({
    siteName: '',
    telegram: currentUser?.telegram ?? '',
    note: '',
  });
  const [error, setError] = useState('');
  const [markupInput, setMarkupInput] = useState(String(currentUser?.resellerMarkup ?? 10));
  const [markupError, setMarkupError] = useState('');

  const summary = currentUser ? getEarningsSummary(state, currentUser.id) : null;
  const cumulative = summary?.total ?? 0;
  // 代理申请门槛与加价范围来自应用状态（数据库 rules），缺失时使用默认值
  const rules = selectRules(state);
  const rt = ruleTexts(rules);
  const threshold = rules.reseller.thresholdUsdt;
  const eligible = cumulative >= threshold;
  const isSupplier = !!currentUser?.roles.includes('supplier');
  const isReseller = !!currentUser?.roles.includes('reseller');
  const rawApplication = currentUser
    ? state.agentApplications.find((a) => a.userId === currentUser.id)
    : undefined;
  const application =
    rawApplication ??
    (isReseller && currentUser
      ? {
          id: 'role-only-reseller',
          userId: currentUser.id,
          siteName:
            currentUser.email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '') || 'my-site',
          telegram: currentUser.telegram,
          note: '',
          status: 'approved' as const,
          createdAt: currentUser.createdAt,
        }
      : undefined);
  const siteSlug = application?.siteName || 'my-site';
  const siteUrl = `https://${siteSlug}.aiflow.site`;
  const customers = currentUser
    ? state.users.filter((user) => user.referredBy === currentUser.id)
    : [];
  const progress = Math.min(100, (cumulative / threshold) * 100);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const result = applyAgent({
      siteName: form.siteName,
      telegram: form.telegram || currentUser?.telegram || '',
      note: form.note,
    });
    if (!result.ok) {
      setError(result.error ?? '提交失败，请稍后重试。');
      return;
    }
    toast.success('代理申请已提交，等待平台审核');
  };

  const saveMarkup = (event: FormEvent) => {
    event.preventDefault();
    setMarkupError('');
    const result = updateResellerMarkup(Number(markupInput));
    if (!result.ok) {
      setMarkupError(result.error ?? '保存失败，请稍后重试。');
      return;
    }
    toast.success('代理加价比例已更新');
  };

  const copySite = async () => {
    const ok = await copyText(siteUrl);
    if (ok) toast.success('代理站点链接已复制');
    else toast.error('复制失败，请手动复制');
  };

  return (
    <>
      <section className="page-hero page-hero--reseller">
        <div className="page-hero-glow page-hero-glow--teal" aria-hidden="true" />
        <div className="container page-hero-inner">
          <div>
            <p className="section-kicker">代理 / Reseller 计划</p>
            <h1>运营你的专属 AI 资源站点</h1>
            <p className="page-hero-lead">
              达到条件的供给方可以申请成为代理：拥有独立站点、自定义费率与客户管理能力。日常客户服务由你负责，结算与技术支持由平台协同处理。
            </p>
            <div className="hero-actions">
              {!currentUser ? (
                <Link to="/login?next=%2Freseller" className="btn btn-primary">
                  登录后申请
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : isReseller ? (
                <a href="#reseller-workspace" className="btn btn-primary">
                  进入代理工作台
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              ) : !isSupplier ? (
                <Link to="/account/settings" className="btn btn-primary">
                  先开通供给方身份
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : (
                <a href="#agent-apply" className="btn btn-primary">
                  {application?.status === 'pending'
                    ? '查看申请状态'
                    : eligible
                      ? '提交代理申请'
                      : '查看申请条件'}
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              )}
              {isSupplier ? (
                <Link to="/supplier/list" className="btn btn-ghost">
                  先上架资源
                </Link>
              ) : (
                <Link to="/market" className="btn btn-ghost">
                  浏览号台市场
                </Link>
              )}
            </div>
          </div>
          <div className="reseller-hero-art">
            <img
              src="/assets/illustrations/storefront.webp"
              alt="代理专属站点示意图"
             
            />
            <div className="reseller-art-badge">
              <Sparkles size={16} aria-hidden="true" />
              累计供货收益满 {rt.resellerThreshold} USDT 可申请
            </div>
          </div>
        </div>
      </section>

      {isReseller && currentUser && (
        <section className="section section--reseller-workspace" id="reseller-workspace">
          <div className="container">
            <div className="section-heading section-heading--split">
              <div>
                <p className="section-kicker">代理工作台</p>
                <h2>你的站点、费率与客户</h2>
              </div>
              <p className="section-desc">
                该工作台仅对已开通代理 / Reseller 角色的账户展示。
              </p>
            </div>
            <div className="reseller-workspace-grid">
              <article className="reseller-ws-card">
                <div className="reseller-ws-head">
                  <span className="reseller-ws-icon" aria-hidden="true">
                    <Globe2 size={20} />
                  </span>
                  <div>
                    <span>专属站点</span>
                    <strong>{siteSlug}.aiflow.site</strong>
                  </div>
                </div>
                <p>平台托管的代理站点地址，用于展示你的费率与可售资源。</p>
                <code className="reseller-site-url">{siteUrl}</code>
                <button type="button" className="btn btn-ghost btn-small" onClick={copySite}>
                  <Copy size={14} aria-hidden="true" />
                  复制站点链接
                </button>
              </article>

              <article className="reseller-ws-card">
                <div className="reseller-ws-head">
                  <span className="reseller-ws-icon" aria-hidden="true">
                    <SlidersHorizontal size={20} />
                  </span>
                  <div>
                    <span>自定义费率</span>
                    <strong>加价比例</strong>
                  </div>
                </div>
                <form className="reseller-markup-form" onSubmit={saveMarkup} noValidate>
                  <label className="field">
                    <span className="field-label">
                      代理加价 <span className="field-hint">{rt.resellerMarkupMin} – {rt.resellerMarkupMax}</span>
                    </span>
                    <span className="input-with-unit">
                      <input
                        className={cn('input', markupError && 'has-error')}
                        inputMode="decimal"
                        value={markupInput}
                        onChange={(event) => setMarkupInput(event.target.value)}
                        aria-label="代理加价比例"
                      />
                      <span>%</span>
                    </span>
                  </label>
                  {markupError && <span className="field-error">{markupError}</span>}
                  <button type="submit" className="btn btn-primary btn-small">
                    保存费率
                  </button>
                </form>
                <p className="reseller-ws-note">
                  当前加价 {currentUser.resellerMarkup ?? 0}%，仅影响代理站点展示价格，实际结算仍按主站规则执行。
                </p>
              </article>

              <article className="reseller-ws-card">
                <div className="reseller-ws-head">
                  <span className="reseller-ws-icon" aria-hidden="true">
                    <Users size={20} />
                  </span>
                  <div>
                    <span>客户管理</span>
                    <strong>{customers.length} 位已绑定客户</strong>
                  </div>
                </div>
                {customers.length === 0 ? (
                  <p>还没有客户通过你的邀请链接注册。可在推荐中心复制邀请链接。</p>
                ) : (
                  <div className="reseller-customer-list">
                    {customers.map((customer) => (
                      <div className="reseller-customer-row" key={customer.id}>
                        <span className="avatar avatar--tiny" aria-hidden="true">
                          {customer.name.slice(0, 1)}
                        </span>
                        <div>
                          <strong>{customer.name}</strong>
                          <span>
                            {customer.email || customer.phone} ·{' '}
                            {customer.roles.map((role) => USER_ROLE_LABEL[role]).join(' / ')}
                          </span>
                        </div>
                        <small>{formatShortDate(customer.createdAt)}</small>
                      </div>
                    ))}
                  </div>
                )}
                <Link to="/account/referrals" className="text-link">
                  管理邀请链接
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </article>
            </div>
          </div>
        </section>
      )}

      <section className="section section--reseller-benefits">
        <div className="container">
          <div className="section-heading section-heading--split">
            <div>
              <p className="section-kicker">代理能获得什么</p>
              <h2>你的站点，你的费率，你的客户</h2>
            </div>
            <p className="section-desc">
              平台托管的代理站点与主站系统相连，让你专注于客户服务与定价，而不是重复搭建结算与调度系统。
            </p>
          </div>
          <div className="benefit-grid">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <article className="benefit-card" key={title}>
                <span className="benefit-icon" aria-hidden="true">
                  <Icon size={21} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--reseller-apply" id="agent-apply">
        <div className="container">
          <div className="reseller-apply-grid">
            <div className="agent-eligibility-card">
              <p className="section-kicker">申请资格</p>
              <h2>累计供货收益达到 {rt.resellerThreshold} USDT</h2>
              <p>
                在主站通过供应号台或 API 额度获得的累计收益达到 {rt.resellerThreshold} USDT 后，即可提交代理申请。邀请链接注册的供应商仍需先满足该条件。
              </p>

              {currentUser && summary ? (
                <>
                  <div className="agent-progress-head">
                    <span>当前累计供货收益</span>
                    <strong>
                      {formatMoney(cumulative)} <small>/ {rt.resellerThreshold} USDT</small>
                    </strong>
                  </div>
                  <div
                    className="agent-progress"
                    role="progressbar"
                    aria-valuenow={Math.round(progress)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="代理申请资格进度"
                  >
                    <span style={{ width: `${progress}%` }} />
                  </div>
                  <div className="agent-progress-meta">
                    <span>
                      {eligible
                        ? '已达到申请条件'
                        : `距离申请条件还差 ${formatMoney(threshold - cumulative)} USDT`}
                    </span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                </>
              ) : (
                <div className="agent-login-callout">
                  <Info size={18} aria-hidden="true" />
                  <div>
                    <strong>登录后查看你的资格进度</strong>
                    <p>使用供给方账户登录，即可查看累计供货收益与可申请状态。</p>
                  </div>
                </div>
              )}

              <div className="agent-requirements">
                <h3>申请前请确认</h3>
                <ul>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    已完成 Telegram 与 USDT TRC20 钱包绑定
                  </li>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    近 90 天无严重违规或虚假凭证记录
                  </li>
                  <li>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    能够承担日常客户沟通与售后支持
                  </li>
                </ul>
              </div>

              <p className="agent-source-note">
                代理资格与站点能力参考 APIKEY 代理计划公开规则，最终以平台审核结果为准。
                <a href={SOURCE_LINKS.apikey} target="_blank" rel="noreferrer" className="text-link">
                  查看来源
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </p>
            </div>

            <div className="agent-apply-card">
              {!currentUser ? (
                <div className="agent-form-state">
                  <span className="agent-state-icon" aria-hidden="true">
                    <Building2 size={26} />
                  </span>
                  <h2>登录后申请</h2>
                  <p>代理申请与你的供给方账户、累计收益和站点信息绑定。请先登录再继续。</p>
                  <Link to="/login?next=%2Freseller" className="btn btn-primary">
                    登录 / 体验账号
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              ) : application ? (
                <div className="agent-form-state">
                  <span
                    className={`agent-state-icon ${
                      application.status === 'approved' ? 'is-success' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {application.status === 'approved' ? (
                      <BadgeCheck size={26} />
                    ) : (
                      <Building2 size={26} />
                    )}
                  </span>
                  <p className="section-kicker">代理申请</p>
                  <h2>
                    {application.status === 'approved'
                      ? '专属站点已开通'
                      : application.status === 'pending'
                        ? '申请已提交，等待审核'
                        : '申请未通过'}
                  </h2>
                  <p>
                    {application.status === 'pending'
                      ? '平台将在 1 个工作日内完成审核，审核结果会通过通知中心告知。审核通过后，你的专属子域名将自动开通。'
                      : application.status === 'approved'
                        ? `站点名称：${application.siteName}。你可以在管理后台设置费率并开始服务客户。`
                        : '请补充资料后重新提交，或联系官方支持了解原因。'}
                  </p>
                  <div className="agent-application-summary">
                    <div>
                      <span>申请站点</span>
                      <strong>{application.siteName}</strong>
                    </div>
                    <div>
                      <span>联系 Telegram</span>
                      <strong>{application.telegram}</strong>
                    </div>
                  </div>
                  <Link to="/account/notifications" className="btn btn-primary">
                    查看通知中心
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              ) : !isSupplier ? (
                <div className="agent-form-state">
                  <span className="agent-state-icon" aria-hidden="true">
                    <Building2 size={26} />
                  </span>
                  <p className="section-kicker">身份限制</p>
                  <h2>申请代理前需要供给方身份</h2>
                  <p>
                    代理 / Reseller 是供给方身份的扩展角色。当前账户尚未开通供给方身份，请先在账户设置中开通，并累计供货收益达到 {rt.resellerThreshold} USDT。
                  </p>
                  <Link to="/account/settings" className="btn btn-primary">
                    前往身份与权限设置
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <>
                  <p className="section-kicker">提交代理申请</p>
                  <h2>开通专属站点</h2>
                  <p className="agent-form-desc">
                    符合条件并提交后，系统会自动记录申请，审核通过后将开通平台托管的专属子域名站点。
                  </p>
                  {error && (
                    <div className="form-alert form-alert--error" role="alert">
                      {error}
                    </div>
                  )}
                  {!eligible && (
                    <div className="form-alert form-alert--info">
                      当前累计供货收益 {formatMoney(cumulative)} USDT，还差{' '}
                      {formatMoney(Math.max(0, threshold - cumulative))} USDT 达到申请条件。
                      你可以继续上架资源或邀请供给方获得分润。
                    </div>
                  )}
                  <form className="form-grid" onSubmit={submit} noValidate>
                    <label className="field">
                      <span className="field-label">
                        期望站点名称 <em>*</em>
                      </span>
                      <input
                        className="input"
                        value={form.siteName}
                        onChange={(event) => setForm({ ...form, siteName: event.target.value })}
                        placeholder="例如：myaiflow"
                        disabled={!eligible}
                      />
                      <span className="field-hint">审核通过后将分配独立的子域名。</span>
                    </label>
                    <label className="field">
                      <span className="field-label">
                        联系 Telegram <em>*</em>
                      </span>
                      <input
                        className="input"
                        value={form.telegram}
                        onChange={(event) => setForm({ ...form, telegram: event.target.value })}
                        placeholder="@yourname"
                        disabled={!eligible}
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">
                        补充说明 <span className="field-hint">选填</span>
                      </span>
                      <textarea
                        className="textarea"
                        rows={4}
                        value={form.note}
                        onChange={(event) => setForm({ ...form, note: event.target.value })}
                        placeholder="介绍你的客户群体、预期服务方式或计划上架的资源。"
                        disabled={!eligible}
                      />
                    </label>
                    <button type="submit" className="btn btn-primary btn-large" disabled={!eligible}>
                      <Send size={17} aria-hidden="true" />
                      提交代理申请
                    </button>
                    {!eligible && (
                      <Link to="/supplier/list" className="btn btn-ghost">
                        去上架资源
                      </Link>
                    )}
                  </form>
                  <p className="agent-form-footnote">
                    <Info size={14} aria-hidden="true" />
                    提交申请即表示你确认所填信息真实有效，并同意遵守平台风险与合规规则。
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="section section--reseller-split">
        <div className="container">
          <div className="section-heading section-heading--split">
            <div>
              <p className="section-kicker">职责与边界</p>
              <h2>你负责客户，平台负责结算与技术</h2>
            </div>
            <p className="section-desc">
              代理可以自行设置费率，但日常客户沟通由代理负责；结算与技术问题由平台处理。
            </p>
          </div>
          <div className="split-grid">
            {SPLIT_ITEMS.map(({ title, icon: Icon, items }) => (
              <article className="split-card" key={title}>
                <span className="split-icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <ul>
                  {items.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={16} aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <div className="reseller-platform-row">
            <span>已连接渠道</span>
            {['claude', 'openai', 'gemini', 'aws-color', 'azure', 'kimi'].map((name) => (
              <PlatformIcon
                key={name}
                src={`/assets/platforms/${
                  name === 'claude'
                    ? 'claude.svg'
                    : name === 'openai'
                      ? 'openai.svg'
                      : name === 'gemini'
                        ? 'gemini.png'
                        : name === 'aws-color'
                          ? 'aws-color.svg'
                          : name === 'azure'
                            ? 'azure.svg'
                            : 'kimi.svg'
                }`}
                alt={name}
                size={22}
              />
            ))}
            <span className="reseller-platform-note">
              <CircleDollarSign size={15} aria-hidden="true" /> 统一以 USDT（TRC20）结算
            </span>
          </div>
          <RiskNotice />
        </div>
      </section>
    </>
  );
}
