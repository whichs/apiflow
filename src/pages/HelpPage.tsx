import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  LifeBuoy,
  Search,
  SearchX,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { SOURCE_LINKS, type FaqItem } from '../data/content';
import {
  fillRulePlaceholders,
  selectFaqCategories,
  selectFaqs,
  selectRules,
} from '../lib/siteContent';
import { useApp } from '../lib/store';
import { cn } from '../lib/format';
import { RiskNotice } from '../components/RiskNotice';

const SUPPORT_CARDS = [
  {
    title: '号台合作支持',
    desc: '号台报价、号型要求与结算安排咨询。',
    handle: '@zhizhishushu',
    href: SOURCE_LINKS.paofuSupport,
    icon: Send,
  },
  {
    title: 'API 额度支持',
    desc: 'API 渠道、报价区间、凭证与结算问题。',
    handle: '@apikey_official',
    href: SOURCE_LINKS.apikeySupport,
    icon: LifeBuoy,
  },
  {
    title: '跑付公告频道',
    desc: '获取号台与结算规则的最新公告。',
    handle: 't.me/ccpaofu',
    href: SOURCE_LINKS.paofuTelegram,
    icon: BookOpen,
  },
  {
    title: 'APIKEY 官方 X',
    desc: '关注 API 额度渠道与费率动态。',
    handle: '@apikey_official',
    href: SOURCE_LINKS.apikeyX,
    icon: ArrowUpRight,
  },
];

export function HelpPage() {
  const { state } = useApp();
  const location = useLocation();
  // 常见问题与规则数字来自应用状态（数据库 /api/state），缺失时退回静态内容
  const rules = selectRules(state);
  const faqs = selectFaqs(state).map((item) => ({
    ...item,
    question: fillRulePlaceholders(item.question, rules),
    answer: fillRulePlaceholders(item.answer, rules),
  }));
  const faqCategories = selectFaqCategories(state);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FaqItem['category'] | 'all'>('all');

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.slice(1);
    setQuery('');
    setCategory('all');
    const timer = window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        if (el instanceof HTMLDetailsElement) el.open = true;
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return faqs.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return `${item.question} ${item.answer} ${item.category}`.toLowerCase().includes(q);
    });
  }, [query, category, faqs]);

  const grouped = useMemo(
    () =>
      faqCategories.map((cat) => ({
        ...cat,
        items: filtered.filter((item) => item.category === cat.key),
      })).filter((group) => group.items.length > 0),
    [filtered, faqCategories],
  );

  return (
    <>
      <section className="page-hero page-hero--help">
        <div className="page-hero-glow" aria-hidden="true" />
        <div className="container page-hero-inner">
          <div>
            <p className="section-kicker">帮助中心</p>
            <h1>常见问题与平台规则</h1>
            <p className="page-hero-lead">
              关于资源筛选、凭证提交、报价区间、收益结算、推荐奖励与风险合规的实用解答。找不到答案时，可以通过 Telegram 联系官方支持。
            </p>
          </div>
          <div className="help-hero-card">
            <span className="help-hero-card-icon" aria-hidden="true">
              <ShieldAlert size={24} />
            </span>
            <div>
              <strong>先了解，再合作</strong>
              <p>所有报价、状态与结算规则以页面当前展示和合作协议为准。</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--alliance-link">
        <div className="container">
          <a
            className="alliance-banner"
            href="https://tokenbank.aogroupai.com/alliance"
            target="_blank"
            rel="noreferrer"
          >
            <span className="alliance-banner-icon" aria-hidden="true">
              <ShieldAlert size={22} />
            </span>
            <span>
              <strong>黑平台曝光 / Token 销售反诈联盟</strong>
              <small>
                跳转到 TokenBank 已公开的反诈联盟名单与上报入口。APIFLOW 不另建名单。
              </small>
            </span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        </div>
      </section>


      <section className="section faq-library">
        <div className="container">
          <div className="faq-tools">
            <label className="faq-search">
              <span className="faq-search-label">搜索全部常见问题</span>
              <span className="faq-search-control">
                <Search size={19} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索问题或答案，例如：结算、报价、推荐"
                />
                {query && (
                  <button type="button" onClick={() => setQuery('')} aria-label="清除搜索">
                    <X size={18} />
                  </button>
                )}
              </span>
            </label>
            <div className="faq-library-top">
              <div className="faq-categories" role="group" aria-label="问题分类">
                <button
                  type="button"
                  className={cn('faq-category-btn', category === 'all' && 'is-active')}
                  onClick={() => setCategory('all')}
                >
                  全部问题
                  <span>{faqs.length}</span>
                </button>
                {faqCategories.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    className={cn('faq-category-btn', category === cat.key && 'is-active')}
                    onClick={() => setCategory(cat.key)}
                  >
                    {cat.label}
                    <span>{faqs.filter((f) => f.category === cat.key).length}</span>
                  </button>
                ))}
              </div>
              <p className="faq-count">
                找到 <strong>{filtered.length}</strong> 个问题
              </p>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state empty-state--small">
              <span className="empty-icon" aria-hidden="true">
                <SearchX size={28} />
              </span>
              <h2>没有找到相关问题</h2>
              <p>请尝试更换关键词或查看全部分类，也可以直接联系官方支持。</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
              >
                清除搜索和分类
              </button>
            </div>
          ) : (
            <div className="faq-library-groups">
              {grouped.map((group) => (
                <section className="faq-group" key={group.key} aria-labelledby={`faq-group-${group.key}`}>
                  <h2 id={`faq-group-${group.key}`}>{group.label}</h2>
                  <div className="faq-panel">
                    {group.items.map((item) => (
                      <details className="faq-library-item" id={item.id} key={item.id}>
                        <summary>
                          <span>{item.question}</span>
                          <ChevronDown size={20} aria-hidden="true" />
                        </summary>
                        <div className="faq-library-answer">
                          <p>{item.answer}</p>
                          {item.source && <span className="faq-source">来源：{item.source}</span>}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          <section className="support-section" aria-labelledby="support-heading">
            <div className="section-heading section-heading--split">
              <div>
                <p className="section-kicker">需要更多帮助</p>
                <h2 id="support-heading">联系官方支持</h2>
              </div>
              <p className="section-desc">
                为避免账号与凭证风险，请仅通过以下官方渠道联系。平台不会在聊天中索要密码或完整 API Key。
              </p>
            </div>
            <div className="support-grid">
              {SUPPORT_CARDS.map(({ icon: Icon, title, desc, handle, href }) => (
                <a
                  key={title}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="support-card"
                >
                  <span className="support-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <div>
                    <strong>{title}</strong>
                    <p>{desc}</p>
                    <span className="support-handle">
                      {handle}
                      <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </section>

          <div className="help-bottom-links">
            <Link to="/rates" className="help-link-card">
              <span>
                <strong>查看公开 API 费率</strong>
                <small>26 个 API 渠道参考费率与 8 个号台公开报价</small>
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link to="/how-it-works" className="help-link-card">
              <span>
                <strong>了解合作流程</strong>
                <small>从选择资源到上架、对接、用量与结算</small>
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>

          <RiskNotice />
        </div>
      </section>
    </>
  );
}
