import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  Check,
  CircleDollarSign,
  Clock3,
  Copy,
  ExternalLink,
  Handshake,
  Heart,
  Info,
  Send,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import {
  CATEGORY_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  type Resource,
} from '../data/resources';
import { SOURCE_LINKS } from '../data/content';
import {
  cn,
  copyText,
  formatMoney,
  formatPrice,
  formatRate,
  resourceCopyText,
  timeAgo,
} from '../lib/format';
import { getUserFavoriteIds, useApp } from '../lib/store';
import { Modal } from '../components/Modal';
import { PlatformIcon } from '../components/PlatformIcon';
import { ResourceCard } from '../components/ResourceCard';
import { RiskNotice } from '../components/RiskNotice';
import { useToast } from '../components/Toast';

interface InquiryForm {
  quantity: string;
  targetPrice: string;
  contact: string;
  note: string;
}

const formatQuoteText = (resource: Resource) =>
  resource.kind === 'api'
    ? `${formatRate(resource.referenceRate ?? resource.quotes[0]?.amount ?? resource.sortPrice)} USDT / $1 用量`
    : `${formatPrice(resource.kind, resource.quotes[0].amount)} / 刀`;

// 详情页「Telegram 联系」统一指向官方联系 TG，并预填与「复制资源信息」一致的资源信息和详情页链接。
const TELEGRAM_CONTACT_URL = 'https://t.me/Joezhu';
const DETAIL_SITE_ORIGIN = 'https://apiflow.aogroupai.com';

const buildTelegramUrl = (resource: Resource) => {
  const info = resourceCopyText({
    name: resource.name,
    channel: resource.channel,
    kind: resource.kind,
    quotes: resource.quotes,
    settle: resource.settle,
    updatedLabel: resource.updatedLabel,
    description: resource.description,
  });
  const text = `您好，我想咨询这条资源。
${info}
详情页：${DETAIL_SITE_ORIGIN}/resources/${encodeURIComponent(resource.id)}`;
  return `${TELEGRAM_CONTACT_URL}?text=${encodeURIComponent(text)}`;
};

export function ResourceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, currentUser, toggleFavorite, createRequest } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const resource = state.resources.find((r) => r.id === id);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [form, setForm] = useState<InquiryForm>({
    quantity: '',
    targetPrice: '',
    contact: '',
    note: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof InquiryForm, string>>>({});
  const [submitError, setSubmitError] = useState('');

  const favorite = !!resource && getUserFavoriteIds(state, currentUser?.id).includes(resource.id);
  const isOwner = !!resource && !!currentUser && resource.ownerId === currentUser.id;
  const unavailable = !!resource && (resource.status === 'review' || resource.status === 'paused');

  useEffect(() => {
    if (!resource) return;
    setForm({
      quantity: '',
      targetPrice: formatQuoteText(resource),
      contact: currentUser?.telegram || currentUser?.email || currentUser?.phone || '',
      note: '',
    });
    setErrors({});
    setSubmitError('');
  }, [resource?.id, currentUser?.id]);

  useEffect(() => {
    if (searchParams.get('inquire') === '1') {
      if (!currentUser && resource) {
        navigate(`/login?next=${encodeURIComponent(`/resources/${resource.id}?inquire=1`)}`, {
          replace: true,
        });
        return;
      }
      if (resource && !isOwner && !unavailable) {
        if (currentUser?.roles.includes('demander')) {
          setInquiryOpen(true);
        } else if (currentUser) {
          toast.info('当前账号未开通需求方身份，请先在账户设置中开通');
        }
      }
      const next = new URLSearchParams(searchParams);
      next.delete('inquire');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, currentUser, resource, isOwner, unavailable]);

  const related = useMemo(() => {
    if (!resource) return [];
    const tagSet = new Set(resource.ratingTagIds ?? []);
    const modelSet = new Set(resource.models);
    const packageSet = new Set(resource.packages);
    return state.resources
      .filter(
        (r) =>
          r.id !== resource.id &&
          r.status !== 'review' &&
          r.status !== 'paused' &&
          (r.kind === resource.kind ||
            r.channel === resource.channel ||
            r.models.some((m) => modelSet.has(m)) ||
            r.packages.some((p) => packageSet.has(p)) ||
            (r.ratingTagIds ?? []).some((id) => tagSet.has(id))),
      )
      .sort((a, b) => {
        const score = (r: Resource) =>
          (r.kind === resource.kind ? 2 : 0) +
          (r.channel === resource.channel ? 2 : 0) +
          (r.settle === resource.settle ? 1 : 0) +
          r.models.filter((m) => modelSet.has(m)).length +
          r.packages.filter((p) => packageSet.has(p)).length +
          (r.ratingTagIds ?? []).filter((id) => tagSet.has(id)).length * 2;
        return score(b) - score(a);
      })
      .slice(0, 3);
  }, [state.resources, resource]);

  const marketEvents = useMemo(() => {
    if (!resource) return [];
    return (state.marketEvents ?? [])
      .filter((event) => event.resourceId === resource.id)
      .slice(0, 12);
  }, [state.marketEvents, resource]);

  const ratingTags = useMemo(() => {
    if (!resource) return [];
    const ids = new Set(resource.ratingTagIds ?? []);
    return (state.ratingTags ?? []).filter((tag) => ids.has(tag.id));
  }, [state.ratingTags, resource]);

  const [calcUsage, setCalcUsage] = useState('10000');
  const channelApiRate = useMemo(() => {
    if (!resource || resource.kind !== 'station') return null;
    const apis = state.resources.filter(
      (r) =>
        r.kind === 'api' &&
        r.channel === resource.channel &&
        r.status !== 'review' &&
        r.status !== 'paused',
    );
    return apis[0] ?? null;
  }, [state.resources, resource]);
  const calcRate =
    channelApiRate?.referenceRate ??
    channelApiRate?.sortPrice ??
    null;
  const calcUsageNumber = Math.max(0, Number(calcUsage) || 0);
  const calcEarnings = calcRate == null ? 0 : calcUsageNumber * calcRate;

  if (!resource) {
    return (
      <section className="section">
        <div className="container empty-state">
          <span className="empty-icon" aria-hidden="true">
            <Info size={30} />
          </span>
          <h1>资源不存在或已下架</h1>
          <p>该资源可能已被删除或暂停展示，请返回号台市场查看其他公开资源。</p>
          <Link to="/market" className="btn btn-primary">
            <ArrowLeft size={16} aria-hidden="true" />
            返回号台市场
          </Link>
        </div>
      </section>
    );
  }

  const isApi = resource.kind === 'api';
  const apiIsPlatformRate = resource.source === 'apikey';
  const apiRateValue = resource.referenceRate ?? resource.quotes[0]?.amount ?? resource.sortPrice;
  const statusLabel = STATUS_LABEL[resource.status];

  const validateInquiry = () => {
    const next: Partial<Record<keyof InquiryForm, string>> = {};
    if (!form.quantity.trim()) next.quantity = '请填写期望数量。';
    if (!form.contact.trim()) next.contact = '请填写 Telegram、邮箱或手机号，便于供给方联系。';
    if (form.note.length > 500) next.note = '备注不能超过 500 字。';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitInquiry = (event: FormEvent) => {
    event.preventDefault();
    setSubmitError('');
    if (!validateInquiry()) return;
    const result = createRequest({
      resourceId: resource.id,
      quantity: form.quantity,
      targetPrice: form.targetPrice,
      contact: form.contact,
      note: form.note,
    });
    if (!result.ok) {
      setSubmitError(result.error ?? '提交失败，请稍后重试。');
      return;
    }
    setInquiryOpen(false);
    toast.success('合作申请已提交，已通知供给方');
    navigate('/account/requests');
  };

  const onCopy = async () => {
    const ok = await copyText(
      resourceCopyText({
        name: resource.name,
        channel: resource.channel,
        kind: resource.kind,
        quotes: resource.quotes,
        settle: resource.settle,
        updatedLabel: resource.updatedLabel,
        description: resource.description,
      }),
    );
    if (ok) toast.success('资源信息已复制');
    else toast.error('复制失败，请手动复制');
  };

  const onFavorite = () => {
    if (!currentUser) {
      navigate(`/login?next=${encodeURIComponent(`/resources/${resource.id}`)}`);
      return;
    }
    toggleFavorite(resource.id);
    toast.success(favorite ? '已取消收藏' : '已加入收藏');
  };

  const openInquiry = () => {
    if (!currentUser) {
      navigate(`/login?next=${encodeURIComponent(`/resources/${resource.id}?inquire=1`)}`);
      return;
    }
    if (isOwner) {
      toast.info('这是您自己上架的资源，可在个人中心管理报价。');
      return;
    }
    if (unavailable) {
      toast.info(`该资源当前为「${statusLabel}」，暂时无法发起合作。`);
      return;
    }
    if (!currentUser.roles.includes('demander')) {
      toast.info('当前账号未开通需求方身份，请先在账户设置中开通');
      navigate('/account/settings');
      return;
    }
    setInquiryOpen(true);
  };

  const platformUrl = resource.platformUrl || resource.officialUrl;

  return (
    <>
      <section className="detail-page">
        <div className="container">
          <nav className="breadcrumbs" aria-label="面包屑">
            <Link to="/market">号台市场</Link>
            <span aria-hidden="true">/</span>
            <Link to={`/market?type=${resource.kind}`}>
              {isApi ? 'API 额度' : '跑付号台'}
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{resource.name}</span>
          </nav>

          <div className="detail-grid">
            <div className="detail-main">
              <article className="detail-card detail-overview">
                <header className="detail-head">
                  <div className="detail-icon-wrap">
                    <PlatformIcon src={resource.icon} alt={`${resource.channel} 图标`} size={36} />
                  </div>
                  <div className="detail-head-copy">
                    <div className="badge-row">
                      <span className="badge badge--source">{resource.sourceLabel}</span>
                      <span className={cn('status-badge', `status-badge--${STATUS_TONE[resource.status]}`)}>
                        <span className="status-dot" aria-hidden="true" />
                        {statusLabel}
                      </span>
                      <span className="badge badge--soft">{CATEGORY_LABEL[resource.category]}</span>
                    </div>
                    <h1>{resource.name}</h1>
                    <p className="detail-subtitle">{resource.subtitle}</p>
                    <p className="detail-updated">
                      <CalendarClock size={14} aria-hidden="true" />
                      信息更新于 {resource.updatedLabel}
                      <span className="detail-meta-sep">·</span>
                      来源：{resource.source === 'apikey' ? 'apikey.im' : resource.source === 'paofu' ? 'paofu.one' : resource.ownerId === 'platform' || !resource.ownerId ? '平台自有' : '平台自营'}
                    </p>
                  </div>
                </header>

                <div className="detail-quote-panel">
                  <div className="quote-panel-head">
                    <span className="panel-eyebrow">当前报价</span>
                    {resource.settle && (
                      <span className="settle-pill">
                        <Clock3 size={13} aria-hidden="true" />
                        {resource.settle}
                      </span>
                    )}
                  </div>
                  {isApi ? (
                    <div className="detail-api-quote">
                      <div>
                        <span className="quote-caption">{apiIsPlatformRate ? '平台参考费率' : '供应报价'}</span>
                        <div className="quote-value-row">
                          <strong>{formatRate(apiRateValue)}</strong>
                          <span>USDT / $1 已接受用量</span>
                        </div>
                      </div>
                      <div className="detail-range-card">
                        <span>允许报价区间</span>
                        <strong>
                          {formatRate(resource.minQuote ?? 0)} – {formatRate(resource.maxQuote ?? 0)}
                        </strong>
                        <small>供应商可在区间内自定义报价，调价仅对之后提交的资源生效。</small>
                      </div>
                    </div>
                  ) : (
                    <div className="detail-station-quotes">
                      {resource.quotes.map((quote) => (
                        <div className="detail-quote-row" key={`${quote.label}-${quote.amount}`}>
                          <span className="detail-quote-label">{quote.label}</span>
                          <div className="detail-quote-price">
                            <strong>{formatPrice(resource.kind, quote.amount)}</strong>
                            {quote.trend === 'up' && <span className="trend-up">↑</span>}
                            <span>{quote.unit}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="detail-description">
                  <h2>资源说明</h2>
                  <p>{resource.description}</p>
                </div>

                <dl className="detail-meta-grid">
                  <div>
                    <dt>渠道</dt>
                    <dd>{resource.channel}</dd>
                  </div>
                  <div>
                    <dt>业务类型</dt>
                    <dd>{resource.types.join(' / ')}</dd>
                  </div>
                  <div>
                    <dt>模型</dt>
                    <dd>{resource.models.join(' / ')}</dd>
                  </div>
                  <div>
                    <dt>套餐 / 覆盖</dt>
                    <dd>{resource.packages.join(' / ')}</dd>
                  </div>
                  <div>
                    <dt>结算方式</dt>
                    <dd>{resource.settle}</dd>
                  </div>
                  <div>
                    <dt>供给方</dt>
                    <dd>{resource.ownerName || '平台认证供给方'}</dd>
                  </div>
                  {isApi && (
                    <div>
                      <dt>渠道代码</dt>
                      <dd>
                        <code>{resource.channelKey}</code>
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>报价单位</dt>
                    <dd>{resource.priceUnit}</dd>
                  </div>
                </dl>
              </article>

              <article className="detail-card detail-notes">
                <h2>合作与结算说明</h2>
                <div className="detail-note-grid">
                  <div className="detail-note">
                    <span className="detail-note-icon" aria-hidden="true">
                      <ShieldCheck size={19} />
                    </span>
                    <div>
                      <strong>合规资源</strong>
                      <p>仅接收拥有、控制或获明确授权提供的 AI 资源，禁止提交盗用或非法获取的凭证。</p>
                    </div>
                  </div>
                  <div className="detail-note">
                    <span className="detail-note-icon" aria-hidden="true">
                      <BadgeCheck size={19} />
                    </span>
                    <div>
                      <strong>报价以页面为准</strong>
                      <p>报价、状态与可报区间可能随上游政策调整，合作前请以详情页最新展示为准。</p>
                    </div>
                  </div>
                  <div className="detail-note">
                    <span className="detail-note-icon" aria-hidden="true">
                      <Clock3 size={19} />
                    </span>
                    <div>
                      <strong>{isApi ? '按有效用量结算' : '随时结算'}</strong>
                      <p>
                        {isApi
                          ? '收益 = 已接受有效用量 × 锁定费率，通过 USDT（TRC20）结算。'
                          : '号台支持随时结算，具体口径请在合作前与供给方沟通确认。'}
                      </p>
                    </div>
                  </div>
                  <div className="detail-note">
                    <span className="detail-note-icon" aria-hidden="true">
                      <Info size={19} />
                    </span>
                    <div>
                      <strong>对接方式</strong>
                      <p>提交合作申请后，系统会生成记录并通知供给方；也可通过 Telegram 预填信息直接沟通。</p>
                    </div>
                  </div>
                </div>
                <div className="detail-source-row">
                  <a
                    href={resource.sourceUrl || SOURCE_LINKS.paofu}
                    target="_blank"
                    rel="noreferrer"
                    className="text-link"
                  >
                    查看数据来源
                    <ExternalLink size={13} aria-hidden="true" />
                  </a>
                  <span className="detail-views">
                    浏览 {resource.views ?? 0} · 收藏 {resource.favoriteCount ?? 0}
                  </span>
                </div>
              </article>


              <div className="detail-extra-stack">
                  {ratingTags.length > 0 && (
                    <article className="panel-card detail-rating-card">
                      <div className="panel-card-head">
                        <p className="panel-eyebrow">评级标签</p>
                        <h2>平台标注</h2>
                        <p>由管理员维护含义，不自动打分。</p>
                      </div>
                      <div className="rating-tag-list">
                        {ratingTags.map((tag) => (
                          <div className="rating-tag-item" key={tag.id}>
                            <strong>{tag.label}</strong>
                            <span>{tag.meaning}</span>
                          </div>
                        ))}
                      </div>
                    </article>
                  )}

                  <article className="panel-card detail-market-card">
                    <div className="panel-card-head">
                      <p className="panel-eyebrow">市场动态</p>
                      <h2>报价与状态变化</h2>
                      <p>只记录本功能上线之后的变更，不回溯历史。</p>
                    </div>
                    {marketEvents.length === 0 ? (
                      <p className="detail-empty-note">暂无动态。资源报价或状态更新后会显示在这里。</p>
                    ) : (
                      <ul className="market-event-list">
                        {marketEvents.map((event) => (
                          <li key={event.id}>
                            <div>
                              <strong>{event.summary}</strong>
                              {(event.fromLabel || event.toLabel) && (
                                <span>
                                  {event.fromLabel || '—'} → {event.toLabel || '—'}
                                </span>
                              )}
                            </div>
                            <small>{timeAgo(event.createdAt)}</small>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>

                  {!isApi && calcRate != null && (
                    <article className="panel-card detail-calc-card" id="station-rate-calculator">
                      <div className="panel-card-head">
                        <p className="section-kicker">收益试算</p>
                        <h2>按同渠道 API 参考费率估算</h2>
                        <p>
                          沿用 API 费率页计算方式：供应商收益 = 有效用量 × 参考费率。号台本身按合作约定结算，此处仅作同渠道费率参考。
                        </p>
                      </div>
                      <div className="calculator-fields">
                        <label className="field">
                          <span className="field-label">渠道参考</span>
                          <input
                            className="input"
                            value={`${resource.channel} · ${channelApiRate?.name ?? 'API 参考'}`}
                            readOnly
                          />
                        </label>
                        <label className="field">
                          <span className="field-label">预计有效用量（USD）</span>
                          <input
                            className="input"
                            inputMode="decimal"
                            value={calcUsage}
                            onChange={(event) => setCalcUsage(event.target.value)}
                          />
                        </label>
                      </div>
                      <p className="calculator-note">
                        <CircleDollarSign size={16} aria-hidden="true" />
                        当前渠道参考费率 {formatRate(calcRate)} USDT / $1 用量；估算结果不代表最终收益。
                      </p>
                      <div className="calculator-result">
                        <span className="calculator-result-label">估算收益</span>
                        <strong>{formatMoney(calcEarnings)}</strong>
                        <span className="calculator-result-unit">USDT</span>
                        <div className="calculator-result-line">
                          <span>{formatMoney(calcUsageNumber)} USD 用量</span>
                          <span>×</span>
                          <span>{formatRate(calcRate)} USDT</span>
                        </div>
                      </div>
                      <Link to="/rates#rate-calculator" className="section-link">
                        打开完整 API 费率试算
                        <ArrowRight size={16} aria-hidden="true" />
                      </Link>
                    </article>
                  )}
                </div>

              <RiskNotice />
            </div>

            <aside className="detail-sidebar">
              <div className="coop-card">
                <div className="coop-card-head">
                  <span className="panel-eyebrow">合作入口</span>
                  <h2>{isApi ? '对接 API 额度' : '对接跑付号台'}</h2>
                  <p>确认适配后提交合作申请，系统会通知供给方。</p>
                </div>

                <div className="coop-quote-summary">
                  <span>
                    当前{isApi ? (apiIsPlatformRate ? '参考费率' : '供应报价') : '公开报价'}
                  </span>
                  {isApi ? (
                    <strong>
                      {formatRate(apiRateValue)}
                      <small> USDT / $1 用量</small>
                    </strong>
                  ) : (
                    <div className="coop-station-quotes">
                      {resource.quotes.map((quote) => (
                        <span key={`${quote.label}-${quote.amount}`}>
                          {quote.label} <strong>{formatPrice(resource.kind, quote.amount)}</strong>
                          <small>{quote.unit}</small>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {isOwner ? (
                  <Link to="/account/resources" className="btn btn-primary coop-main-btn">
                    管理我的资源
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary coop-main-btn"
                    onClick={openInquiry}
                    disabled={unavailable}
                  >
                    <Handshake size={18} aria-hidden="true" />
                    发起合作 / 询价
                  </button>
                )}
                {unavailable && (
                  <p className="coop-unavailable-note">
                    {resource.status === 'review'
                      ? '资源正在审核中，审核通过后即可接受合作。'
                      : '资源已暂停展示，暂时无法发起合作。'}
                  </p>
                )}

                <button type="button" className="btn btn-ghost coop-secondary-btn" onClick={onCopy}>
                  <Copy size={16} aria-hidden="true" />
                  复制资源信息
                </button>

                <div className="coop-mini-actions">
                  <button
                    type="button"
                    className={cn('btn btn-ghost btn-small coop-mini-btn', favorite && 'is-active')}
                    onClick={onFavorite}
                    aria-pressed={favorite}
                  >
                    <Heart size={15} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
                    {favorite ? '已收藏' : '收藏'}
                  </button>
                  <a
                    href={buildTelegramUrl(resource)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost btn-small coop-mini-btn"
                  >
                    <Send size={15} aria-hidden="true" />
                    Telegram 联系
                  </a>
                </div>

                {platformUrl && (
                  <a
                    href={platformUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-teal coop-secondary-btn"
                  >
                    {isApi ? '访问官方站点' : '访问号台网址'}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                )}

                <div className="coop-supplier">
                  <span className="supplier-avatar" aria-hidden="true">
                    {(resource.ownerName || '平').slice(0, 1)}
                  </span>
                  <div>
                    <strong>{resource.ownerName || '平台认证供给方'}</strong>
                    <span>已完成基础资料与钱包绑定</span>
                  </div>
                  <UserRound size={17} aria-hidden="true" />
                </div>
                <p className="coop-footnote">
                  请勿在公开渠道发送密码、Cookie 或完整 API Key。合作前请核验授权与履约条件。
                </p>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="section section--related">
          <div className="container">
            <div className="section-heading section-heading--row">
              <div>
                <p className="section-kicker">继续浏览</p>
                <h2>优质台匹配</h2>
                <p className="section-desc">按渠道、模型、套餐、结算方式与评级标签相近的公开资源，仅供对照，不自动分配。</p>
              </div>
              <Link to="/market" className="section-link">
                查看全部资源
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="resource-grid">
              {related.map((item) => (
                <ResourceCard key={item.id} resource={item} />
              ))}
            </div>
          </div>
        </section>
      )}

      <Modal
        open={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        title="发起合作 / 询价"
        eyebrow={`${isApi ? 'API 额度' : '跑付号台'} · ${resource.name}`}
        size="md"
        footer={
          <div className="modal-form-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setInquiryOpen(false)}
            >
              取消
            </button>
            <button type="submit" form="inquiry-form" className="btn btn-primary">
              <Send size={16} aria-hidden="true" />
              提交合作申请
            </button>
          </div>
        }
      >
        <form id="inquiry-form" className="form-grid" onSubmit={submitInquiry} noValidate>
          {submitError && (
            <div className="form-alert form-alert--error" role="alert">
              {submitError}
            </div>
          )}
          <div className="resource-mini-summary">
            <PlatformIcon src={resource.icon} alt={resource.channel} size={26} />
            <div>
              <strong>{resource.name}</strong>
              <span>
                {resource.channel} · {formatQuoteText(resource)}
              </span>
            </div>
            <span className={cn('status-badge', `status-badge--${STATUS_TONE[resource.status]}`)}>
              {statusLabel}
            </span>
          </div>

          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">
                期望数量 <em>*</em>
              </span>
              <input
                className={cn('input', errors.quantity && 'has-error')}
                value={form.quantity}
                onChange={(event) => setForm({ ...form, quantity: event.target.value })}
                placeholder={isApi ? '例如：5,000 USDT 用量' : '例如：50,000 刀'}
                aria-invalid={!!errors.quantity}
              />
              {errors.quantity && <span className="field-error">{errors.quantity}</span>}
            </label>
            <label className="field">
              <span className="field-label">目标报价</span>
              <input
                className="input"
                value={form.targetPrice}
                onChange={(event) => setForm({ ...form, targetPrice: event.target.value })}
                placeholder="选填，例如：2.2 / 刀"
              />
            </label>
          </div>

          <label className="field">
            <span className="field-label">
              联系方式 <em>*</em>
            </span>
            <input
              className={cn('input', errors.contact && 'has-error')}
              value={form.contact}
              onChange={(event) => setForm({ ...form, contact: event.target.value })}
              placeholder="Telegram、邮箱或手机号"
              aria-invalid={!!errors.contact}
            />
            {errors.contact && <span className="field-error">{errors.contact}</span>}
          </label>

          <label className="field">
            <span className="field-label">
              备注 <span className="field-hint">选填，最多 500 字</span>
            </span>
            <textarea
              className={cn('textarea', errors.note && 'has-error')}
              value={form.note}
              onChange={(event) => setForm({ ...form, note: event.target.value })}
              rows={4}
              placeholder={
                isApi
                  ? '例如：需要的模型、使用周期、是否需要近 7 天用量记录等。'
                  : '例如：号型、模型、套餐、数量与期望结算节奏。'
              }
              aria-invalid={!!errors.note}
            />
            {errors.note && <span className="field-error">{errors.note}</span>}
          </label>

          <div className="form-info-note">
            <Info size={15} aria-hidden="true" />
            提交后系统会生成合作记录并通知供给方。请在沟通中核验资源授权与结算条件，勿发送完整凭证。
          </div>
        </form>
      </Modal>
    </>
  );
}
