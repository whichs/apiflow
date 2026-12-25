import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CircleDollarSign,
  Gift,
  Handshake,
  Layers3,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Store,
  Wallet,
} from 'lucide-react';
import { cn, maskWallet } from '../../lib/format';
import { getEarningsSummary, getUnreadCount } from '../../lib/selectors';
import { useApp } from '../../lib/store';
import { USER_ROLE_LABEL } from '../../lib/types';

export function AccountLayout() {
  const { currentUser, state } = useApp();
  if (!currentUser) return null;
  const unread = getUnreadCount(state, currentUser.id);
  const summary = getEarningsSummary(state, currentUser.id);
  const isSupplier = currentUser.roles.includes('supplier');
  const isDemander = currentUser.roles.includes('demander');
  const isReseller = currentUser.roles.includes('reseller');
  const isAdmin = currentUser.roles.includes('admin');
  const roleSummary = currentUser.roles.map((role) => USER_ROLE_LABEL[role]).join(' · ');
  const workspaceDesc = isSupplier
    ? '在一个工作台管理资源、合作申请、收益结算、推荐奖励与账户设置。'
    : isAdmin
      ? '在一个工作台查看平台运营概况、通知与账户安全设置。'
      : '在一个工作台管理合作申请、收藏资源与账户设置。';

  const NAV_ITEMS: {
    to: string;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    end?: boolean;
  }[] = [
    { to: '/account', end: true, label: '概览', icon: LayoutDashboard },
    ...(isSupplier ? [{ to: '/account/resources', label: '我的资源', icon: Layers3 }] : []),
    ...(isSupplier || isDemander
      ? [{ to: '/account/requests', label: '合作申请', icon: Handshake }]
      : []),
    ...(isSupplier
      ? [
          { to: '/account/earnings', label: '收益结算', icon: Wallet },
          { to: '/account/referrals', label: '推荐中心', icon: Gift },
        ]
      : []),
    ...(isReseller ? [{ to: '/reseller', label: '代理工作台', icon: Store }] : []),
    { to: '/account/notifications', label: '通知', icon: Bell, badge: unread },
    { to: '/account/settings', label: '账户设置', icon: Settings },
  ];

  return (
    <section className="account-page">
      <div className="container">
        <nav className="breadcrumbs" aria-label="面包屑">
          <Link to="/">首页</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">个人中心</span>
        </nav>

        <div className="account-page-head">
          <div>
            <p className="section-kicker">{roleSummary} 工作台</p>
            <h1>个人中心</h1>
            <p>{workspaceDesc}</p>
          </div>
        </div>

        <div className="account-grid">
          <aside className="account-sidebar">
            <div className="account-user-card">
              <div className="account-user-top">
                <span className="avatar avatar--large" aria-hidden="true">
                  {currentUser.name.slice(0, 1)}
                </span>
                <div>
                  <strong>{currentUser.name}</strong>
                  <span className="account-role-row">
                    {currentUser.roles.map((role) => (
                      <span className="mini-tag" key={role}>
                        {USER_ROLE_LABEL[role]}
                      </span>
                    ))}
                    {currentUser.status === 'disabled' && (
                      <span className="mini-tag mini-tag--danger">已停用</span>
                    )}
                  </span>
                </div>
              </div>
              <div className="account-user-info">
                <span>{currentUser.email || currentUser.phone || '未绑定登录方式'}</span>
                <span>{currentUser.telegram || 'Telegram 未绑定'}</span>
                {(currentUser.wallet || isSupplier) && (
                  <span className="account-wallet-line">
                    <Wallet size={14} aria-hidden="true" />
                    {maskWallet(currentUser.wallet)}
                  </span>
                )}
              </div>
              <Link to="/account/settings" className="account-user-edit">
                编辑资料与权限
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <nav className="account-nav" aria-label="个人中心导航">
              {NAV_ITEMS.map(({ to, label, icon: Icon, badge, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) => cn('account-nav-link', isActive && 'is-active')}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                  {typeof badge === 'number' && badge > 0 && (
                    <span className="account-nav-badge">{badge > 9 ? '9+' : badge}</span>
                  )}
                </NavLink>
              ))}
            </nav>

            {isSupplier ? (
              <div className="account-side-card">
                <span className="account-side-card-icon" aria-hidden="true">
                  <CircleDollarSign size={20} />
                </span>
                <span>当前可提现</span>
                <strong>
                  {summary.available.toLocaleString('zh-CN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  <small>USDT</small>
                </strong>
                <Link to="/account/earnings" className="btn btn-teal btn-small">
                  收益明细
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="account-side-card">
                <span className="account-side-card-icon" aria-hidden="true">
                  <ShieldCheck size={20} />
                </span>
                <span>当前账户身份</span>
                <strong className="account-side-role">{roleSummary}</strong>
                <Link to="/account/settings" className="btn btn-teal btn-small">
                  身份与权限
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            )}
          </aside>

          <div className="account-content">
            <Outlet />
          </div>
        </div>
      </div>
    </section>
  );
}
