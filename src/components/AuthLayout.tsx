import type { ReactNode } from 'react';
import { BadgeCheck, Layers3, ShieldCheck, Wallet } from 'lucide-react';
import { Brand } from './Logo';
import { ruleTexts, selectRules } from '../lib/siteContent';
import { useApp } from '../lib/store';

const ASIDE_POINTS = [
  {
    icon: Layers3,
    text: '号台与 API 额度，统一在一个前台展示与筛选',
  },
  {
    icon: Wallet,
    text: 'USDT · TRC20 结算，收益、明细与提现记录可追踪',
  },
  {
    icon: ShieldCheck,
    text: '凭证仅保存不可逆指纹，操作与通知全程留痕',
  },
  {
    icon: BadgeCheck,
    text: '同一用户可同时拥有供给方与需求方身份',
  },
];

export function AuthLayout({
  children,
  mode,
}: {
  children: ReactNode;
  mode: 'login' | 'register';
}) {
  const { state } = useApp();
  const rt = ruleTexts(selectRules(state));
  return (
    <section className="auth-page">
      <div className="container auth-grid">
        <aside className="auth-aside">
          <div className="auth-aside-bg" aria-hidden="true" />
          <div className="auth-aside-content">
            <Brand light />
            <p className="auth-eyebrow">统一 AI 资源交易前台</p>
            <h1>
              让资源与价格，
              <br />
              在这里对齐。
            </h1>
            <p className="auth-lead">
              聚合跑付号台公开报价与 API 额度供应商市场。无论你是供给方还是需求方，都可以在同一个账户里完成浏览、合作、上架与结算。
            </p>
            <ul className="auth-points">
              {ASIDE_POINTS.map(({ icon: Icon, text }) => (
                <li key={text}>
                  <span className="auth-point-icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <div className="auth-aside-stats">
            <div>
              <strong>08</strong>
              <span>公开号台</span>
            </div>
            <div>
              <strong>26</strong>
              <span>API 渠道</span>
            </div>
            <div>
              <strong>{rt.referralInitialRate}</strong>
              <span>推荐奖励</span>
            </div>
          </div>
          <div className="auth-aside-ribbon" aria-hidden="true">
            {mode === 'login' ? 'WELCOME BACK · APIFLOW' : 'JOIN THE EXCHANGE · APIFLOW'}
          </div>
        </aside>
        <div className="auth-form-wrap">{children}</div>
      </div>
    </section>
  );
}
