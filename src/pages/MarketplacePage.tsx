import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Filter,
  RotateCcw,
  Search,
  SearchX,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  CHANNEL_FILTERS,
  STATUS_LABEL,
  type Resource,
  type ResourceStatus,
} from '../data/resources';
import { cn } from '../lib/format';
import { useApp } from '../lib/store';
import { ResourceCard } from '../components/ResourceCard';
import { RiskNotice } from '../components/RiskNotice';

type SortKey = 'recommended' | 'priceAsc' | 'priceDesc' | 'updated';

const SORT_LABEL: Record<SortKey, string> = {
  recommended: '综合推荐',
  priceAsc: '报价从低到高',
  priceDesc: '报价从高到低',
  updated: '最近更新',
};

export function MarketplacePage() {
  const { state } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const typeParam = searchParams.get('type');
  const type: 'all' | 'station' | 'api' =
    typeParam === 'station' || typeParam === 'api' ? typeParam : 'all';

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [channel, setChannel] = useState(searchParams.get('channel') ?? '全部');
  const [status, setStatus] = useState<'all' | Extract<ResourceStatus, 'collecting' | 'open'>>('all');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [modelFilter, setModelFilter] = useState('全部');
  const [packageFilter, setPackageFilter] = useState('全部');
  const [settleFilter, setSettleFilter] = useState('全部');
  const [sort, setSort] = useState<SortKey>('recommended');
  const [visibleCount, setVisibleCount] = useState(12);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);

  const liveResources = useMemo(
    () => state.resources.filter((r) => r.status !== 'review' && r.status !== 'paused'),
    [state.resources],
  );

  const setType = (next: 'all' | 'station' | 'api') => {
    const params = new URLSearchParams(searchParams);
    if (next === 'all') params.delete('type');
    else params.set('type', next);
    setSearchParams(params, { replace: true });
  };

  useEffect(() => {
    setVisibleCount(12);
  }, [type, channel, query, status, priceMin, priceMax, modelFilter, packageFilter, settleFilter, sort]);

  const channelCounts = useMemo(() => {
    const counts: Record<string, number> = { 全部: liveResources.length };
    for (const r of liveResources) counts[r.channel] = (counts[r.channel] ?? 0) + 1;
    return counts;
  }, [liveResources]);

  const modelOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of liveResources) for (const m of r.models) if (m.trim()) set.add(m.trim());
    return ['全部', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'zh'))];
  }, [liveResources]);

  const packageOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of liveResources) for (const p of r.packages) if (p.trim()) set.add(p.trim());
    return ['全部', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'zh'))];
  }, [liveResources]);

  const settleOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of liveResources) if (r.settle?.trim()) set.add(r.settle.trim());
    return ['全部', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'zh'))];
  }, [liveResources]);

  const typeCounts = useMemo(
    () => ({
      all: liveResources.length,
      station: liveResources.filter((r) => r.kind === 'station').length,
      api: liveResources.filter((r) => r.kind === 'api').length,
    }),
    [liveResources],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const min = priceMin.trim() === '' ? null : Number(priceMin);
    const max = priceMax.trim() === '' ? null : Number(priceMax);
    let list: Resource[] = liveResources.filter((r) => {
      if (type !== 'all' && r.kind !== type) return false;
      if (channel !== '全部' && r.channel !== channel) return false;
      if (status !== 'all' && r.status !== status) return false;
      if (modelFilter !== '全部' && !r.models.includes(modelFilter)) return false;
      if (packageFilter !== '全部' && !r.packages.includes(packageFilter)) return false;
      if (settleFilter !== '全部' && r.settle !== settleFilter) return false;
      if (q) {
        const haystack = [
          r.name,
          r.provider,
          r.channel,
          r.channelKey ?? '',
          r.description,
          r.models.join(' '),
          r.packages.join(' '),
          r.tags.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (min !== null && (Number.isNaN(min) || r.sortPrice < min)) return false;
      if (max !== null && (Number.isNaN(max) || r.sortPrice > max)) return false;
      return true;
    });
    list = [...list];
    if (sort === 'priceAsc') list.sort((a, b) => a.sortPrice - b.sortPrice);
    if (sort === 'priceDesc') list.sort((a, b) => b.sortPrice - a.sortPrice);
    if (sort === 'updated') {
      list.sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
    }
    return list;
  }, [liveResources, type, channel, status, query, priceMin, priceMax, modelFilter, packageFilter, settleFilter, sort]);

  const hasFilters =
    type !== 'all' ||
    channel !== '全部' ||
    status !== 'all' ||
    query.trim() !== '' ||
    priceMin.trim() !== '' ||
    priceMax.trim() !== '' ||
    modelFilter !== '全部' ||
    packageFilter !== '全部' ||
    settleFilter !== '全部' ||
    sort !== 'recommended';

  const resetFilters = () => {
    setQuery('');
    setChannel('全部');
    setStatus('all');
    setPriceMin('');
    setPriceMax('');
    setModelFilter('全部');
    setPackageFilter('全部');
    setSettleFilter('全部');
    setSort('recommended');
    const params = new URLSearchParams(searchParams);
    params.delete('type');
    setSearchParams(params, { replace: true });
  };

  const secondaryFilterCount =
    (modelFilter !== '全部' ? 1 : 0) +
    (packageFilter !== '全部' ? 1 : 0) +
    (settleFilter !== '全部' ? 1 : 0) +
    (priceMin.trim() !== '' || priceMax.trim() !== '' ? 1 : 0);

  const priceUnit =
    type === 'api'
      ? 'USDT / $1 用量'
      : type === 'station'
        ? '/ 刀'
        : '按当前资源类型';

  return (
    <>
      <section className="page-hero page-hero--market">
        <div className="page-hero-glow" aria-hidden="true" />
        <div className="container page-hero-inner">
          <div>
            <p className="section-kicker">号台市场</p>
            <h1>找到适合你的 AI 资源</h1>
            <p className="page-hero-lead">
              按渠道、类型、模型、套餐、结算方式、报价区间与状态筛选公开号台和 API 额度。也可按同类标签对照相近资源。
            </p>
          </div>
          <div className="market-hero-stats">
            <div>
              <strong>{typeCounts.station}</strong>
              <span>跑付号台</span>
            </div>
            <div>
              <strong>{typeCounts.api}</strong>
              <span>API 渠道</span>
            </div>
            <div>
              <strong>24H</strong>
              <span>号台结算</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--market">
        <div className="container">
          <div className="filter-panel">
            <div className="type-tabs" role="tablist" aria-label="资源类型">
              {(
                [
                  { key: 'all', label: '全部资源', icon: Sparkles },
                  { key: 'station', label: '跑付号台', icon: Filter },
                  { key: 'api', label: 'API 额度', icon: SlidersHorizontal },
                ] as const
              ).map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={type === key}
                  className={cn('type-tab', type === key && 'is-active')}
                  onClick={() => setType(key)}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                  <span className="tab-count">{typeCounts[key]}</span>
                </button>
              ))}
            </div>

            <div className="filter-search-row">
              <label className="search-field">
                <Search size={18} aria-hidden="true" />
                <span className="sr-only">搜索资源</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索号台名称、渠道、模型或 API 服务商"
                />
                {query && (
                  <button
                    type="button"
                    className="search-clear"
                    aria-label="清除搜索"
                    onClick={() => setQuery('')}
                  >
                    ×
                  </button>
                )}
              </label>
              <label className="select-field">
                <span className="sr-only">排序方式</span>
                <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
                  {Object.entries(SORT_LABEL).map(([key, label]) => (
                    <option value={key} key={key}>
                      {label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </label>
            </div>

            <div className="filter-chip-row">
              <span className="filter-label">渠道</span>
              <div className="filter-chips">
                {CHANNEL_FILTERS.map((item) => (
                  <button
                    type="button"
                    key={item}
                    className={cn('chip-button', channel === item && 'is-active')}
                    onClick={() => setChannel(item)}
                  >
                    {item}
                    <span>{channelCounts[item] ?? 0}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="filter-bottom-row">
              <div className="filter-group">
                <span className="filter-label">状态</span>
                <div className="segmented-control">
                  <button
                    type="button"
                    className={status === 'all' ? 'is-active' : ''}
                    onClick={() => setStatus('all')}
                  >
                    全部
                  </button>
                  <button
                    type="button"
                    className={status === 'collecting' ? 'is-active' : ''}
                    onClick={() => setStatus('collecting')}
                  >
                    {STATUS_LABEL.collecting}
                  </button>
                  <button
                    type="button"
                    className={status === 'open' ? 'is-active' : ''}
                    onClick={() => setStatus('open')}
                  >
                    {STATUS_LABEL.open}
                  </button>
                </div>
              </div>

            <button
              type="button"
              className={cn('more-filters-toggle', moreFiltersOpen && 'is-open')}
              aria-expanded={moreFiltersOpen}
              aria-controls="market-more-filters"
              onClick={() => setMoreFiltersOpen((value) => !value)}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>{moreFiltersOpen ? '收起更多筛选' : '更多筛选'}</span>
              {secondaryFilterCount > 0 && (
                <span className="more-filters-count">已选 {secondaryFilterCount}</span>
              )}
              <ChevronDown size={16} aria-hidden="true" className="more-filters-chevron" />
            </button>

            <div
              id="market-more-filters"
              className={cn('filter-secondary', moreFiltersOpen && 'is-open')}
            >
            <div className="filter-group">
              <span className="filter-label">模型</span>
              <select
                className="input input--compact"
                value={modelFilter}
                onChange={(event) => setModelFilter(event.target.value)}
                aria-label="按模型筛选"
              >
                {modelOptions.map((item) => (
                  <option value={item} key={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <span className="filter-label">套餐</span>
              <select
                className="input input--compact"
                value={packageFilter}
                onChange={(event) => setPackageFilter(event.target.value)}
                aria-label="按套餐筛选"
              >
                {packageOptions.map((item) => (
                  <option value={item} key={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <span className="filter-label">结算方式</span>
              <select
                className="input input--compact"
                value={settleFilter}
                onChange={(event) => setSettleFilter(event.target.value)}
                aria-label="按结算方式筛选"
              >
                {settleOptions.map((item) => (
                  <option value={item} key={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group filter-group--price">
                <span className="filter-label">
                  报价区间 <small>{priceUnit}</small>
                </span>
                <div className="price-inputs">
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={priceMin}
                    onChange={(event) => setPriceMin(event.target.value)}
                    placeholder="最低"
                    aria-label="最低报价"
                  />
                  <span aria-hidden="true">–</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={priceMax}
                    onChange={(event) => setPriceMax(event.target.value)}
                    placeholder="最高"
                    aria-label="最高报价"
                  />
                </div>
              </div>

            </div>
              {hasFilters && (
                <button type="button" className="btn btn-ghost btn-small reset-btn" onClick={resetFilters}>
                  <RotateCcw size={14} aria-hidden="true" />
                  重置筛选
                </button>
              )}
            </div>
          </div>

          <div className="results-head">
            <p>
              显示 <strong>{filtered.length}</strong> / {liveResources.length} 个资源
              {type !== 'all' && (
                <span className="results-type-note">
                  · {type === 'station' ? '跑付号台' : 'API 额度'}
                </span>
              )}
            </p>
            <span className="results-sort-note">
              当前排序：{SORT_LABEL[sort]}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">
                <SearchX size={30} />
              </span>
              <h2>没有找到匹配的资源</h2>
              <p>请尝试调整渠道、状态或报价区间，或者清空关键词重新搜索。</p>
              <button type="button" className="btn btn-primary" onClick={resetFilters}>
                <RotateCcw size={16} aria-hidden="true" />
                重置全部筛选
              </button>
            </div>
          ) : (
            <>
              <div className="resource-grid resource-grid--market">
                {filtered.slice(0, visibleCount).map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
              {visibleCount < filtered.length && (
                <div className="load-more-wrap">
                  <button
                    type="button"
                    className="btn btn-ghost btn-large"
                    onClick={() => setVisibleCount((value) => value + 12)}
                  >
                    加载更多资源（剩余 {filtered.length - visibleCount} 个）
                    <ArrowRight size={17} aria-hidden="true" />
                  </button>
                </div>
              )}
            </>
          )}

          <div className="market-bottom">
            <div className="market-note">
              <strong>还没找到合适的？</strong>
              <span>可以上架自己的资源，或对照 API 费率设置更有竞争力的报价。</span>
              <Link to="/supplier/list" className="text-link">
                上架资源
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <RiskNotice compact />
          </div>
        </div>
      </section>
    </>
  );
}
