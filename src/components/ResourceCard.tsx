import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Clock3, Copy, Handshake, Heart, ShieldCheck } from 'lucide-react';
import {
  CATEGORY_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  type Resource,
} from '../data/resources';
import {
  cn,
  copyText,
  formatPrice,
  formatRate,
  resourceCopyText,
  timeAgo,
} from '../lib/format';
import { getUserFavoriteIds, useApp } from '../lib/store';
import { useToast } from './Toast';
import { PlatformIcon } from './PlatformIcon';

export function ResourceCard({ resource }: { resource: Resource }) {
  const { currentUser, state, toggleFavorite } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const favorite = getUserFavoriteIds(state, currentUser?.id).includes(resource.id);
  const isApi = resource.kind === 'api';
  const apiIsPlatformRate = resource.source === 'apikey';
  const apiRateValue = resource.referenceRate ?? resource.quotes[0]?.amount ?? resource.sortPrice;
  const statusLabel = STATUS_LABEL[resource.status];

  const requireLogin = (target: string) => {
    navigate(`/login?next=${encodeURIComponent(target)}`);
  };

  const onCopy = async () => {
    const text = resourceCopyText({
      name: resource.name,
      channel: resource.channel,
      kind: resource.kind,
      quotes: resource.quotes,
      settle: resource.settle,
      updatedLabel: resource.updatedLabel,
      description: resource.description,
    });
    const ok = await copyText(text);
    if (ok) toast.success('资源信息已复制');
    else toast.error('复制失败，请手动选择文字复制');
  };

  const onFavorite = () => {
    if (!currentUser) {
      requireLogin(`/resources/${resource.id}`);
      return;
    }
    toggleFavorite(resource.id);
    toast.success(favorite ? '已取消收藏' : '已加入收藏');
  };

  const onInquire = () => {
    const target = `/resources/${resource.id}?inquire=1`;
    if (!currentUser) requireLogin(target);
    else if (!currentUser.roles.includes('demander')) {
      toast.info('当前账号未开通需求方身份，请先在账户设置中开通');
      navigate('/account/settings');
    }
    else navigate(target);
  };

  return (
    <article className={cn('resource-card', isApi ? 'resource-card--api' : 'resource-card--station')}>
      <header className="card-head">
        <div className="card-head-left">
          <PlatformIcon src={resource.icon} alt={`${resource.channel} 图标`} size={24} />
          <span className="card-channel">{resource.channel}</span>
          <span className="card-source">{resource.source === 'apikey' ? 'APIKEY' : resource.source === 'paofu' ? '跑付' : '平台'}</span>
        </div>
        <div className="card-head-right">
          <span className={cn('status-badge', `status-badge--${STATUS_TONE[resource.status]}`)}>
            <span className="status-dot" aria-hidden="true" />
            {statusLabel}
          </span>
          <button
            type="button"
            className={cn('favorite-btn', favorite && 'is-active')}
            aria-label={favorite ? '取消收藏' : '收藏资源'}
            aria-pressed={favorite}
            onClick={onFavorite}
          >
            <Heart size={16} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="card-title-wrap">
        <h3>
          <Link to={`/resources/${resource.id}`}>{resource.name}</Link>
        </h3>
        <p className="card-subtitle">{resource.subtitle}</p>
      </div>

      <div className="card-quote-panel">
        {isApi ? (
          <>
            <div className="api-quote">
              <span className="quote-caption">{apiIsPlatformRate ? '平台参考费率' : '供应报价'}</span>
              <div className="quote-value-row">
                <strong>{formatRate(apiRateValue)}</strong>
                <span>USDT / $1 用量</span>
              </div>
            </div>
            <div className="api-range-row">
              <span>可报区间</span>
              <strong>
                {formatRate(resource.minQuote ?? 0)} – {formatRate(resource.maxQuote ?? 0)}
              </strong>
            </div>
          </>
        ) : (
          resource.quotes.map((quote) => (
            <div className="station-quote" key={`${quote.label}-${quote.amount}`}>
              <span className="quote-label">{quote.label}</span>
              <span className="quote-price">
                <strong>{formatPrice(resource.kind, quote.amount)}</strong>
                {quote.trend === 'up' && <span className="trend-up">↑</span>}
                <small>{quote.unit}</small>
              </span>
            </div>
          ))
        )}
        <div className="settle-pill">
          <Clock3 size={13} aria-hidden="true" />
          {resource.settle}
        </div>
      </div>

      <dl className="card-meta">
        <div>
          <dt>类型</dt>
          <dd className="chip-row">
            {resource.types.map((type) => (
              <span className="chip" key={type}>
                {type}
              </span>
            ))}
          </dd>
        </div>
        <div>
          <dt>模型</dt>
          <dd className="chip-row">
            {resource.models.map((model) => (
              <span className="chip chip--subtle" key={model}>
                {model}
              </span>
            ))}
          </dd>
        </div>
        {!isApi ? (
          <div>
            <dt>套餐</dt>
            <dd className="chip-row">
              {resource.packages.map((pkg) => (
                <span className="chip chip--subtle" key={pkg}>
                  {pkg}
                </span>
              ))}
            </dd>
          </div>
        ) : (
          <div>
            <dt>类别</dt>
            <dd className="chip-row">
              <span className="chip chip--subtle">{CATEGORY_LABEL[resource.category]}</span>
              <span className="chip chip--subtle">
                <ShieldCheck size={12} aria-hidden="true" />
                已核验渠道
              </span>
            </dd>
          </div>
        )}
      </dl>

      <footer className="card-foot">
        <span className="card-time" title={`更新于 ${resource.updatedLabel}`}>
          更新于 {timeAgo(resource.updatedAt)}
        </span>
        <div className="card-actions">
          <Link to={`/resources/${resource.id}`} className="card-action card-action--primary">
            查看详情
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <button type="button" className="card-action" onClick={onCopy}>
            <Copy size={14} aria-hidden="true" />
            复制
          </button>
          <button type="button" className="card-action card-action--inquire" onClick={onInquire}>
            <Handshake size={14} aria-hidden="true" />
            发起合作
          </button>
        </div>
      </footer>
    </article>
  );
}
