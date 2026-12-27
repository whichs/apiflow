import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  FileCheck2,
  Landmark,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { DEMAND_STEPS, SUPPLY_STEPS } from '../data/content';
import { cn } from '../lib/format';
import { RiskNotice } from '../components/RiskNotice';
import { ruleTexts, selectRules, type RuleTexts } from '../lib/siteContent';
import { useApp } from '../lib/store';

const ELIGIBILITY = [
  {
    icon: ShieldCheck,
    title: '具备授权',
    text: '您拥有或控制该资源，并有权将其用于平台对接。',
  },
  {
    icon: CheckCircle2,
    title: '有效可用',
    text: '资源处于可用状态，并符合渠道当前的上架要求。',
  },
  {
    icon: FileCheck2,
    title: '信息准确',
    text: '资源类型、渠道、报价、模型与套餐等信息填写准确。',
  },
];

const buildSettlementItems = (rt: RuleTexts) => [
  { label: '结算资产', value: 'USDT', icon: Wallet },
  { label: '结算网络', value: 'TRON（TRC20）', icon: Landmark },
  { label: `不超过 ${rt.settlementAutoLimit} USDT`, value: '自动处理', icon: CheckCircle2 },
  { label: `超过 ${rt.settlementAutoLimit} USDT`, value: `${rt.settlementManualHours} 小时内人工处理`, icon: BadgeCheck },
];

export function HowItWorksPage() {
  const { state } = useApp();
  const rt = ruleTexts(selectRules(state));
  const SETTLEMENT_ITEMS = buildSettlementItems(rt);
  return (
    <>
      <section className="page-hero page-hero--how">
        <div className="page-hero-glow" aria-hidden="true" />
        <div className="container page-hero-inner">
          <div>
            <p className="section-kicker">合作流程</p>
            <h1>看清信息，再开始合作。</h1>
            <p className="page-hero-lead">
              把合作前需要核对的信息集中在一起：选择资源或上架资源、确认报价与规则、提交凭证、跟踪用量与结算。核心操作路径不超过三步。
            </p>
            <div className="hero-actions">
              <Link to="/market" className="btn btn-primary">
                浏览号台市场
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/supplier/list" className="btn btn-teal">
                上架我的资源
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="how-hero-card">
            <span className="how-hero-card-kicker">一条清晰的供给链路</span>
            <div className="how-hero-line">
              <span>注册</span>
              <i aria-hidden="true">→</i>
              <span>上架</span>
              <i aria-hidden="true">→</i>
              <span>报价</span>
              <i aria-hidden="true">→</i>
              <span>用量</span>
              <i aria-hidden="true">→</i>
              <span>结算</span>
            </div>
            <div className="how-hero-card-note">
              <ShieldCheck size={16} aria-hidden="true" />
              凭证加密传输，结算记录可追踪
            </div>
          </div>
        </div>
      </section>

      <section className="section section--workflow">
        <div className="container">
          <div className="section-heading section-heading--split">
            <div>
              <p className="section-kicker">供给方流程</p>
              <h2>从资源到结算，四步完成</h2>
            </div>
            <p className="section-desc">
              选择渠道和报价，提交合规资源，在个人中心查看已接受用量、收益明细与结算进度。
            </p>
          </div>
          <div className="workflow-grid workflow-grid--large">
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
        </div>
      </section>

      <section className="section section--demand">
        <div className="container">
          <div className="section-heading section-heading--split">
            <div>
              <p className="section-kicker">需求方流程</p>
              <h2>三步完成对接</h2>
            </div>
            <p className="section-desc">
              直接浏览公开资源，按需筛选后询价或发起合作。未登录用户会在发起合作前被引导登录。
            </p>
          </div>
          <div className="demand-grid">
            {DEMAND_STEPS.map((step) => (
              <article className="demand-card" key={step.index}>
                <span className="demand-card-index">{step.index}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
          <div className="demand-footer-note">
            <span>
              <BadgeCheck size={17} aria-hidden="true" />
              双方确认后进入后续流程，合作申请、状态与沟通记录都保存在个人中心。
            </span>
            <Link to="/market" className="section-link">
              开始浏览资源
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      
      <section className="section section--downstream">
        <div className="container">
          <div className="section-heading">
            <p className="section-kicker">商业对接</p>
            <h2>下游客户如何对接</h2>
            <p className="section-desc">
              面向 IP 厂商、中转站、台主、大厂直营、私台与散户的信息对接说明。APIFLOW 提供资源浏览与合作申请，不承诺结算、库存或站外未列明的服务。
            </p>
          </div>
          <div className="downstream-grid">
            <article className="downstream-card">
              <strong>IP厂商</strong>
              <p>在号台市场按渠道与模型筛选资源，确认报价与结算方式后，以需求方身份提交合作申请，并在账户资料中标注客户类型。</p>
            </article>
            <article className="downstream-card">
              <strong>中转站</strong>
              <p>对照公开资源的模型、套餐与结算方式，发起询价或合作申请；需要持续跟进时，可收藏资源以便接收状态变化通知。</p>
            </article>
            <article className="downstream-card">
              <strong>台主</strong>
              <p>若自有号台或额度可对外提供，开通供给方身份并上架；若以采购为主，保持需求方身份并按客户类型标注为台主。</p>
            </article>
            <article className="downstream-card">
              <strong>大厂直营</strong>
              <p>通过合作申请留下对接需求与联系方式，由供给方确认后线下继续沟通授权与履约条件。</p>
            </article>
            <article className="downstream-card">
              <strong>私台</strong>
              <p>先核对着装信息与状态，再提交合作申请。平台只做信息撮合与申请留痕，不代管账号、不提供调用网关。</p>
            </article>
            <article className="downstream-card">
              <strong>散户</strong>
              <p>浏览公开资源并发起合作申请即可。可在账户设置中选择「散户」客户类型，便于供给方识别对接场景。</p>
            </article>
          </div>
          <div className="demand-footer-note">
            <span>
              <BadgeCheck size={17} aria-hidden="true" />
              对接入口仍是号台市场与合作申请，不新增菜单。
            </span>
            <Link to="/market" className="section-link">
              去号台市场
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="section section--eligibility">
        <div className="container">
          <div className="eligibility-panel">
            <div className="eligibility-copy">
              <p className="section-kicker">提交之前</p>
              <h2>只提交您拥有或获授权提供的资源。</h2>
              <p>
                资源需符合平台当前准入要求。提交前，请确认资源类型并准确填写相关信息；系统会自动记录操作日志并校验凭证指纹。
              </p>
              <Link to="/help#faq-eligible" className="section-link">
                查看上架条件
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="eligibility-grid">
              {ELIGIBILITY.map(({ icon: Icon, title, text }) => (
                <div className="eligibility-item" key={title}>
                  <span className="eligibility-icon" aria-hidden="true">
                    <Icon size={21} />
                  </span>
                  <strong>{title}</strong>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section section--settlement-info">
        <div className="container">
          <div className="settlement-band">
            <div className="settlement-copy">
              <p className="section-kicker">收益与结算</p>
              <h2>收益清晰，USDT 结算。</h2>
              <p>
                收益按照已接受用量与资源当时有效的供应费率计算。提交结算申请后，将通过 TRON（TRC20）网络以 USDT 支付。
              </p>
              <div className="settlement-formula">
                <span>供应商收益</span>
                <strong>=</strong>
                <span>已接受的有效用量</span>
                <strong>×</strong>
                <span>锁定的供应费率</span>
              </div>
              <p className="settlement-note">
                仅提交资源不会产生收益；额度必须通过真实客户的有效使用被消耗。请在合作前确认当前费率与生效时间。
              </p>
              <Link to="/supplier/list" className="btn btn-primary">
                开始上架资源
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="settlement-cards">
              {SETTLEMENT_ITEMS.map(({ label, value, icon: Icon }) => (
                <div className="settlement-item" key={label}>
                  <span className="settlement-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <div>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section section--how-bottom">
        <div className="container">
          <RiskNotice />
        </div>
      </section>
    </>
  );
}
