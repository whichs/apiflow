import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock3,
  ExternalLink,
  Info,
  Search,
  SearchX,
} from 'lucide-react';
import {
  selectApiChannels,
  CATEGORY_LABEL,
  RATE_CATEGORY_FILTERS,
  RESOURCE_COUNTS,
  STATUS_LABEL,
  STATUS_TONE,
  type ResourceCategory,
} from '../data/resources';
import { formatMoney, formatPrice, formatRate, cn } from '../lib/format';
import { useApp } from '../lib/store';
import { PlatformIcon } from '../components/PlatformIcon';
import { RiskNotice } from '../components/RiskNotice';

type RatesTab = 'api' | 'station';

export function RatesPage() {
  const { state } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<RatesTab>(
    searchParams.get('tab') === 'station' ? 'station' : 'api',
  );
  const [apiQuery, setApiQuery] = useState('');
  const [apiCategory, setApiCategory] = useState<ResourceCategory | 'all'>('all');
  const [stationQuery, setStationQuery] = useState('');
  const [stationChannel, setStationChannel] = useState('全部');
  const [calcCode, setCalcCode] = useState('gpt-openai');
  const [calcUsage, setCalcUsage] = useState('10000');

  const stations = useMemo(
    () => state.resources.filter((r) => r.kind === 'station' && r.status !== 'review' && r.status !== 'paused'),
    [state.resources],
  );

  const changeTab = (next: RatesTab) => {
    setTab(next);
    const params = new URLSearchParams(searchParams);
    if (next === 'station') params.set('tab', 'station');
    else params.delete('tab');
    setSearchParams(params, { replace: true });
  };

  // API 渠道费率来自应用状态（数据库 /api/state），状态中没有 API 渠道时回退到静态数据
  const apiChannels = useMemo(() => selectApiChannels(state.resources), [state.resources]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: apiChannels.length };
    for (const r of apiChannels) counts[r.category] = (counts[r.category] ?? 0) + 1;
    return counts;
  }, [apiChannels]);

  const filteredApi = useMemo(() => {
    const q = apiQuery.trim().toLowerCase();
    return apiChannels.filter((r) => {
      if (apiCategory !== 'all' && r.category !== apiCategory) return false;
      if (!q) return true;
      return [r.name, r.provider, r.channelKey ?? '', r.channel, r.models.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [apiChannels, apiQuery, apiCategory]);

  const filteredStations = useMemo(() => {
    const q = stationQuery.trim().toLowerCase();
    return stations.filter((r) => {
      if (stationChannel !== '全部' && r.channel !== stationChannel) return false;
      if (!q) return true;
      return [r.name, r.channel, r.models.join(' '), r.packages.join(' '), r.description]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [stations, stationQuery, stationChannel]);

  const referenceRates = apiChannels.map((r) => r.referenceRate ?? r.sortPrice);
  const minRate = Math.min(...referenceRates);
  const maxRate = Math.max(...referenceRates);
  const selectedCalc = apiChannels.find((r) => r.channelKey === calcCode) ?? apiChannels[0];
  const calcRate = selectedCalc.referenceRate ?? selectedCalc.sortPrice;
  const calcUsageNumber = Math.max(0, Number(calcUsage) || 0);
  const calcEarnings = calcUsageNumber * calcRate;

  const stationChannels = ['全部', ...Array.from(new Set(stations.map((s) => s.channel)))];

  return (
    <>
      <section className="page-hero page-hero--rates">
        <div className="page-hero-glow page-hero-glow--teal" aria-hidden="true" />
        <div className="container page-hero-inner">
          <div>
            <p className="section-kicker">公开 API 费率</p>
            <h1>报价透明，规则清晰。</h1>
            <p className="page-hero-lead">
              对照各 API 渠道的平台参考费率与允许报价区间，以及跑付号台的公开收购报价。所有价格均以当前页面与合作协议为准。
            </p>
            <div className="hero-actions">
              <Link to="/supplier/list?type=api" className="btn btn-primary">
                按费率上架 API 额度
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a href="#rate-calculator" className="btn btn-ghost">
                <Calculator size={16} aria-hidden="true" />
                收益试算
              </a>
            </div>
          </div>
          <div className="rate-hero-stats">
            <div>
              <span>API 渠道</span>
              <strong>{RESOURCE_COUNTS.apiChannels}</strong>
            </div>
            <div>
              <span>平台参考费率</span>
              <strong>
                {formatRate(minRate)} – {formatRate(maxRate)}
              </strong>
              <small>USDT / $1 用量</small>
            </div>
            <div>
              <span>跑付号台</span>
              <strong>{RESOURCE_COUNTS.stations}</strong>
              <small>公开收购报价</small>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--rates">
        <div className="container">
          <div className="rate-tabs-row">
            <div className="rate-tabs" role="tablist" aria-label="费率类型">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'api'}
                className={cn('rate-tab', tab === 'api' && 'is-active')}
                onClick={() => changeTab('api')}
              >
                API 额度费率
                <span>{apiChannels.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'station'}
                className={cn('rate-tab', tab === 'station' && 'is-active')}
                onClick={() => changeTab('station')}
              >
                跑付号台报价
                <span>{stations.length}</span>
              </button>
            </div>
            <p className="rate-sync-note">
              <Clock3 size={14} aria-hidden="true" />
              API 费率同步于 2026/12/15 08:55 · 数据来源 apikey.im
            </p>
          </div>

          {tab === 'api' ? (
            <>
              <div className="rate-toolbar">
                <label className="search-field">
                  <Search size={18} aria-hidden="true" />
                  <span className="sr-only">搜索 API 渠道</span>
                  <input
                    type="search"
                    value={apiQuery}
                    onChange={(event) => setApiQuery(event.target.value)}
                    placeholder="搜索服务商、渠道或渠道代码"
                  />
                  {apiQuery && (
                    <button
                      type="button"
                      className="search-clear"
                      aria-label="清除搜索"
                      onClick={() => setApiQuery('')}
                    >
                      ×
                    </button>
                  )}
                </label>
                <div className="filter-chips">
                  {RATE_CATEGORY_FILTERS.map((item) => (
                    <button
                      type="button"
                      key={item.key}
                      className={cn('chip-button', apiCategory === item.key && 'is-active')}
                      onClick={() => setApiCategory(item.key)}
                    >
                      {item.label}
                      <span>{categoryCounts[item.key] ?? 0}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rates-meta-row">
                <p>
                  显示 <strong>{filteredApi.length}</strong> / {apiChannels.length} 条渠道报价
                </p>
                <p className="rates-meta-hint">
                  单位：USDT / $1 已接受 API 用量。平台参考价仅供参考，供应商可在允许区间内自定义报价。
                </p>
              </div>

              {filteredApi.length === 0 ? (
                <div className="empty-state empty-state--small">
                  <span className="empty-icon" aria-hidden="true">
                    <SearchX size={26} />
                  </span>
                  <h2>没有匹配的渠道报价</h2>
                  <p>请尝试其他服务商、渠道或分类关键词。</p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setApiQuery('');
                      setApiCategory('all');
                    }}
                  >
                    清除搜索与筛选
                  </button>
                </div>
              ) : (
                <>
                  <div className="table-wrap rates-desktop">
                    <table className="rate-table">
                      <thead>
                        <tr>
                          <th scope="col">服务商 / 渠道</th>
                          <th scope="col">平台参考费率</th>
                          <th scope="col">可报区间</th>
                          <th scope="col">状态</th>
                          <th scope="col">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredApi.map((resource) => (
                          <tr key={resource.id}>
                            <td>
                              <div className="rate-provider">
                                <span className="rate-provider-icon">
                                  <PlatformIcon
                                    src={resource.icon}
                                    alt={resource.channel}
                                    size={24}
                                  />
                                </span>
                                <div>
                                  <strong>{resource.name}</strong>
                                  <span>
                                    <code>{resource.channelKey}</code>
                                    <em>{CATEGORY_LABEL[resource.category]}</em>
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div className="rate-number">
                                <strong>{formatRate(resource.referenceRate ?? resource.sortPrice)}</strong>
                                <span>USDT / $1 用量</span>
                              </div>
                            </td>
                            <td>
                              <div className="rate-range">
                                <span>{formatRate(resource.minQuote ?? 0)}</span>
                                <span>– {formatRate(resource.maxQuote ?? 0)}</span>
                              </div>
                            </td>
                            <td>
                              <span className={cn('status-badge', `status-badge--${STATUS_TONE[resource.status]}`)}>
                                <span className="status-dot" aria-hidden="true" />
                                {STATUS_LABEL[resource.status]}
                              </span>
                            </td>
                            <td>
                              <div className="table-actions">
                                <Link
                                  to={`/supplier/list?type=api&channel=${resource.channelKey}`}
                                  className="btn btn-primary btn-xs"
                                >
                                  按此费率上架
                                </Link>
                                {resource.officialUrl && (
                                  <a
                                    href={resource.officialUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="icon-text-link"
                                    aria-label={`访问 ${resource.name} 官网`}
                                  >
                                    官网
                                    <ExternalLink size={12} aria-hidden="true" />
                                  </a>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rates-mobile">
                    {filteredApi.map((resource) => (
                      <article className="mobile-rate-card" key={resource.id}>
                        <header>
                          <span className="rate-provider-icon">
                            <PlatformIcon src={resource.icon} alt={resource.channel} size={22} />
                          </span>
                          <div>
                            <strong>{resource.name}</strong>
                            <code>{resource.channelKey}</code>
                          </div>
                          <span className={cn('status-badge', `status-badge--${STATUS_TONE[resource.status]}`)}>
                            {STATUS_LABEL[resource.status]}
                          </span>
                        </header>
                        <dl>
                          <div>
                            <dt>平台参考费率</dt>
                            <dd>
                              <strong>{formatRate(resource.referenceRate ?? resource.sortPrice)}</strong>
                              <span>USDT / $1</span>
                            </dd>
                          </div>
                          <div>
                            <dt>可报区间</dt>
                            <dd>
                              {formatRate(resource.minQuote ?? 0)} – {formatRate(resource.maxQuote ?? 0)}
                            </dd>
                          </div>
                        </dl>
                        <Link
                          to={`/supplier/list?type=api&channel=${resource.channelKey}`}
                          className="btn btn-primary btn-small"
                        >
                          按此费率上架
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </article>
                    ))}
                  </div>
                </>
              )}

              <div className="calculator-card" id="rate-calculator">
                <div className="calculator-copy">
                  <p className="section-kicker">收益试算</p>
                  <h2>你的用量，对应多少收益？</h2>
                  <p>
                    供应商收益 = 已接受的有效用量 × 锁定供应费率。输入预计用量，选择渠道，查看参考估算。
                  </p>
                  <div className="calculator-formula">
                    <span>供应商收益</span>
                    <strong>=</strong>
                    <span>有效用量</span>
                    <strong>×</strong>
                    <span>约定供应费率</span>
                  </div>
                  <div className="calculator-fields">
                    <label className="field">
                      <span className="field-label">渠道</span>
                      <span className="select-field">
                        <select value={calcCode} onChange={(event) => setCalcCode(event.target.value)}>
                          {apiChannels.map((r) => (
                            <option key={r.id} value={r.channelKey}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={16} aria-hidden="true" />
                      </span>
                    </label>
                    <label className="field">
                      <span className="field-label">预计有效用量（USD）</span>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        step="100"
                        value={calcUsage}
                        onChange={(event) => setCalcUsage(event.target.value)}
                      />
                    </label>
                  </div>
                  <p className="calculator-note">
                    <Info size={14} aria-hidden="true" />
                    当前渠道参考费率 {formatRate(calcRate)} USDT / $1 用量；估算结果不代表最终收益，实际以有效用量与锁定费率为准。
                  </p>
                </div>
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
              </div>

              <p className="rate-disclaimer">
                <CheckCircle2 size={15} aria-hidden="true" />
                平台价格仅供参考，并非您的个人报价。请在供给方上架页确认当前价格及允许的报价区间；报价调整仅对之后提交的资源生效。
              </p>
            </>
          ) : (
            <>
              <div className="rate-toolbar">
                <label className="search-field">
                  <Search size={18} aria-hidden="true" />
                  <span className="sr-only">搜索号台</span>
                  <input
                    type="search"
                    value={stationQuery}
                    onChange={(event) => setStationQuery(event.target.value)}
                    placeholder="搜索号台名称、模型或套餐"
                  />
                  {stationQuery && (
                    <button
                      type="button"
                      className="search-clear"
                      aria-label="清除搜索"
                      onClick={() => setStationQuery('')}
                    >
                      ×
                    </button>
                  )}
                </label>
                <div className="filter-chips">
                  {stationChannels.map((item) => (
                    <button
                      type="button"
                      key={item}
                      className={cn('chip-button', stationChannel === item && 'is-active')}
                      onClick={() => setStationChannel(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rates-meta-row">
                <p>
                  显示 <strong>{filteredStations.length}</strong> / {stations.length} 个公开号台
                </p>
                <p className="rates-meta-hint">
                  单位：/ 刀。同一号台的多档报价分别展示，报价与套餐以号台详情为准。
                </p>
              </div>

              {filteredStations.length === 0 ? (
                <div className="empty-state empty-state--small">
                  <span className="empty-icon" aria-hidden="true">
                    <SearchX size={26} />
                  </span>
                  <h2>没有匹配的号台</h2>
                  <p>请尝试其他渠道或关键词。</p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setStationQuery('');
                      setStationChannel('全部');
                    }}
                  >
                    清除搜索与筛选
                  </button>
                </div>
              ) : (
                <>
                  <div className="table-wrap rates-desktop">
                    <table className="rate-table rate-table--station">
                      <thead>
                        <tr>
                          <th scope="col">号台 / 渠道</th>
                          <th scope="col">当前报价</th>
                          <th scope="col">业务类型</th>
                          <th scope="col">模型 / 套餐</th>
                          <th scope="col">更新时间</th>
                          <th scope="col">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredStations.map((resource) => (
                          <tr key={resource.id}>
                            <td>
                              <div className="rate-provider">
                                <span className="rate-provider-icon">
                                  <PlatformIcon src={resource.icon} alt={resource.channel} size={24} />
                                </span>
                                <div>
                                  <strong>
                                    <Link to={`/resources/${resource.id}`}>{resource.name}</Link>
                                  </strong>
                                  <span>
                                    {resource.channel}
                                    <em>{resource.types.join(' / ')}</em>
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div className="station-rate-quotes">
                                {resource.quotes.map((quote) => (
                                  <div key={`${quote.label}-${quote.amount}`}>
                                    <span>{quote.label}</span>
                                    <strong>{formatPrice(resource.kind, quote.amount)}</strong>
                                    <small>{quote.unit}</small>
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td>
                              <div className="chip-row">
                                {resource.types.map((type) => (
                                  <span className="chip" key={type}>
                                    {type}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td>
                              <div className="station-tags">
                                <span>{resource.models.join(' / ')}</span>
                                <div className="chip-row">
                                  {resource.packages.map((pkg) => (
                                    <span className="chip chip--subtle" key={pkg}>
                                      {pkg}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="table-date">{resource.updatedLabel}</span>
                            </td>
                            <td>
                              <div className="table-actions">
                                <Link to={`/resources/${resource.id}`} className="btn btn-primary btn-xs">
                                  查看详情
                                </Link>
                                <Link
                                  to={`/supplier/list?type=station&channel=${resource.channel}`}
                                  className="icon-text-link"
                                >
                                  去上架
                                  <ArrowUpRight size={12} aria-hidden="true" />
                                </Link>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rates-mobile">
                    {filteredStations.map((resource) => (
                      <article className="mobile-rate-card" key={resource.id}>
                        <header>
                          <span className="rate-provider-icon">
                            <PlatformIcon src={resource.icon} alt={resource.channel} size={22} />
                          </span>
                          <div>
                            <strong>{resource.name}</strong>
                            <code>{resource.channel} · {resource.types.join(' / ')}</code>
                          </div>
                          <span className={cn('status-badge', `status-badge--${STATUS_TONE[resource.status]}`)}>
                            {STATUS_LABEL[resource.status]}
                          </span>
                        </header>
                        <dl>
                          {resource.quotes.map((quote) => (
                            <div key={`${quote.label}-${quote.amount}`}>
                              <dt>{quote.label}</dt>
                              <dd>
                                <strong>{formatPrice(resource.kind, quote.amount)}</strong>
                                <span>{quote.unit}</span>
                              </dd>
                            </div>
                          ))}
                        </dl>
                        <div className="mobile-rate-actions">
                          <Link to={`/resources/${resource.id}`} className="btn btn-primary btn-small">
                            查看详情
                          </Link>
                          <Link
                            to={`/supplier/list?type=station&channel=${resource.channel}`}
                            className="btn btn-ghost btn-small"
                          >
                            去上架
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          <div className="rates-bottom">
            <div className="rates-bottom-cta">
              <div>
                <strong>有 API 额度或号台资源要出售？</strong>
                <p>按当前费率与允许区间上架，自动校验通过后即可展示在号台市场。</p>
              </div>
              <Link to="/supplier/list" className="btn btn-primary">
                立即上架资源
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <RiskNotice compact />
          </div>
        </div>
      </section>
    </>
  );
}
