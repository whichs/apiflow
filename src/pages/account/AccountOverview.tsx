import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock3,
  Gift,
  Handshake,
  Heart,
  Layers3,
  Plus,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  REQUEST_STATUS_LABEL,
  type CooperationRequest,
  type Notification,
} from '../../lib/types';
import { formatMoney, formatShortDate, timeAgo, cn } from '../../lib/format';
import {
  getEarningsSummary,
  getIncomingRequests,
  getOutgoingRequests,
  getUserNotifications,
  getUserResources,
} from '../../lib/selectors';
import { getUserFavoriteIds, useApp } from '../../lib/store';
import { RiskNotice } from '../../components/RiskNotice';

const requestTone = (status: CooperationRequest['status']) => {
  if (status === 'pending') return 'warning';
  if (status === 'confirmed') return 'info';
  if (status === 'rejected') return 'danger';
  return 'success';
};

const notificationIcon = (kind: Notification['kind']) => {
  if (kind === 'request') return Handshake;
  if (kind === 'settlement') return Wallet;
  if (kind === 'referral') return Gift;
  return Bell;
};

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return '早上好';
  if (hour < 18) return '下午好';
  return '晚上好';
};

export function AccountOverview() {
  const { currentUser, state } = useApp();
  if (!currentUser) return null;

  const isSupplier = currentUser.roles.includes('supplier');
  const isDemander = currentUser.roles.includes('demander');
  const isAdmin = currentUser.roles.includes('admin');
  const isReseller = currentUser.roles.includes('reseller');
  const summaryMode: 'supplier' | 'demander' | 'admin' | 'reseller' = isSupplier
    ? 'supplier'
    : isAdmin
      ? 'admin'
      : isDemander
        ? 'demander'
        : isReseller
          ? 'reseller'
          : 'supplier';

  const resellerApplication = state.agentApplications.find((a) => a.userId === currentUser.id);
  const resellerSiteSlug =
    resellerApplication?.siteName ||
    currentUser.email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '') ||
    'my-site';
  const resellerCustomers = state.users.filter((user) => user.referredBy === currentUser.id).length;

  const summary = getEarningsSummary(state, currentUser.id);
  const resources = getUserResources(state, currentUser.id);
  const incoming = getIncomingRequests(state, currentUser.id);
  const outgoing = getOutgoingRequests(state, currentUser.id);
  const requests = [...incoming, ...outgoing]
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .slice(0, 4);
  const notifications = getUserNotifications(state, currentUser.id).slice(0, 4);
  const pendingIncoming = incoming.filter((r) => r.status === 'pending').length;
  const pendingOutgoing = outgoing.filter((r) => r.status === 'pending').length;
  const completedOutgoing = outgoing.filter((r) => r.status === 'completed').length;
  const pendingResources = state.resources.filter((r) => r.status === 'review').length;
  const pendingWithdrawals = state.withdrawals.filter((w) => w.status === 'processing').length;
  const pendingAgents = state.agentApplications.filter((a) => a.status === 'pending').length;

  const quickActions = (
    isSupplier
      ? [
          {
            to: '/supplier/list',
            icon: Plus,
            title: '上架资源',
            desc: '号台或 API 额度，三步提交',
          },
          {
            to: '/market',
            icon: Sparkles,
            title: '浏览号台市场',
            desc: '按渠道与报价筛选公开资源',
          },
          {
            to: '/rates',
            icon: TrendingUp,
            title: '查看 API 费率',
            desc: '对照参考费率与允许区间',
          },
        ]
      : isAdmin
        ? [
            {
              to: '/rates',
              icon: TrendingUp,
              title: '查看 API 费率',
              desc: '对照参考费率与允许区间',
            },
            {
              to: '/help',
              icon: Bell,
              title: '帮助中心',
              desc: '查看平台规则与 FAQ',
            },
          ]
        : summaryMode === 'reseller'
          ? [
              {
                to: '/market',
                icon: Sparkles,
                title: '浏览号台市场',
                desc: '按渠道与报价筛选公开资源',
              },
              {
                to: '/help',
                icon: Bell,
                title: '帮助中心',
                desc: '了解合作流程与风险提示',
              },
            ]
          : [
              {
                to: '/help',
                icon: Bell,
                title: '帮助中心',
                desc: '了解合作流程与风险提示',
              },
            ]
  ).filter((action) => {
    const sidebarPaths = new Set<string>([
      '/account',
      '/account/notifications',
      '/account/settings',
      ...(isSupplier
        ? ['/account/resources', '/account/requests', '/account/earnings', '/account/referrals']
        : []),
      ...(isDemander && !isSupplier ? ['/account/requests'] : []),
      ...(isReseller ? ['/reseller'] : []),
    ]);
    return !sidebarPaths.has(action.to);
  });

  const statCards =
    summaryMode === 'supplier'
      ? [
          {
            to: '/account/earnings',
            icon: Clock3,
            tone: 'amber',
            label: '待结算',
            value: formatMoney(summary.pending),
            unit: 'USDT',
            sub: '有效用量确认后进入结算',
          },
          {
            to: '/account/earnings',
            icon: Wallet,
            tone: 'green',
            label: '可提现',
            value: formatMoney(summary.available),
            unit: 'USDT',
            sub: `处理中 ${formatMoney(summary.processing)} USDT`,
          },
          {
            to: '/account/earnings',
            icon: TrendingUp,
            tone: 'blue',
            label: '本月收益',
            value: formatMoney(summary.month),
            unit: 'USDT',
            sub: '按有效用量 × 锁定费率',
          },
          {
            to: '/account/resources',
            icon: Layers3,
            tone: 'teal',
            label: '我的资源',
            value: String(resources.length),
            unit: '个',
            sub: `${resources.filter((r) => r.status === 'review').length} 个审核中`,
          },
        ]
      : summaryMode === 'admin'
        ? [
            {
              to: '/admin',
              icon: Users,
              tone: 'blue',
              label: '平台用户',
              value: String(state.users.length),
              unit: '人',
              sub: `${state.users.filter((u) => u.status === 'disabled').length} 个已停用`,
            },
            {
              to: '/admin',
              icon: Layers3,
              tone: 'amber',
              label: '待审资源',
              value: String(pendingResources),
              unit: '个',
              sub: '等待平台审核或下发',
            },
            {
              to: '/admin',
              icon: Wallet,
              tone: 'green',
              label: '待处理提现',
              value: String(pendingWithdrawals),
              unit: '笔',
              sub: '需管理员确认',
            },
            {
              to: '/admin',
              icon: Handshake,
              tone: 'teal',
              label: '待审代理',
              value: String(pendingAgents),
              unit: '份',
              sub: '等待平台审核',
            },
          ]
        : summaryMode === 'reseller'
          ? [
              {
                to: '/reseller',
                icon: Store,
                tone: 'blue',
                label: '专属站点',
                value: resellerSiteSlug,
                unit: '.aiflow.site',
                sub: '代理工作台中的站点地址',
              },
              {
                to: '/reseller',
                icon: TrendingUp,
                tone: 'teal',
                label: '当前加价',
                value: String(currentUser.resellerMarkup ?? 0),
                unit: '%',
                sub: '仅影响代理站点展示价格',
              },
              {
                to: '/reseller',
                icon: Users,
                tone: 'green',
                label: '已绑定客户',
                value: String(resellerCustomers),
                unit: '位',
                sub: '通过邀请链接注册的客户',
              },
            ]
        : [
            {
              to: '/account/requests',
              icon: Handshake,
              tone: 'blue',
              label: '我发起的合作',
              value: String(outgoing.length),
              unit: '条',
              sub: `${pendingOutgoing} 条待确认`,
            },
            {
              to: '/account/requests',
              icon: Clock3,
              tone: 'amber',
              label: '待确认',
              value: String(pendingOutgoing),
              unit: '条',
              sub: '等待供给方处理',
            },
            {
              to: '/account/requests',
              icon: CheckCircle2,
              tone: 'green',
              label: '已完成',
              value: String(completedOutgoing),
              unit: '条',
              sub: '历史完成合作',
            },
            {
              to: '/market',
              icon: Heart,
              tone: 'teal',
              label: '收藏资源',
              value: String(getUserFavoriteIds(state, currentUser.id).length),
              unit: '个',
              sub: '可继续查看或发起合作',
            },
          ];

  return (
    <div className="account-overview">
      <div className="account-welcome">
        <div>
          <p className="section-kicker">工作台概览</p>
          <h2>
            {greeting()}，{currentUser.name}
          </h2>
          {summaryMode === 'supplier' && (
            <p>
              你有 <strong>{pendingIncoming}</strong> 条待处理合作申请，
              <strong>{summary.pending.toFixed(2)} USDT</strong> 待结算。继续完善报价与资源，获取更多有效合作。
            </p>
          )}
          {summaryMode === 'admin' && (
            <p>
              平台当前有 <strong>{pendingResources}</strong> 个待审资源、
              <strong>{pendingWithdrawals}</strong> 笔待处理提现与{' '}
              <strong>{pendingAgents}</strong> 份代理申请。前往管理后台完成审核。
            </p>
          )}
          {summaryMode === 'reseller' && (
            <p>
              在代理工作台查看专属站点、加价比例与已绑定客户。
            </p>
          )}
          {summaryMode === 'demander' && (
            <p>
              你有 <strong>{pendingOutgoing}</strong> 条进行中的合作 / 询价，
              <strong>{outgoing.length}</strong> 条历史记录。浏览公开资源，向合适的供给方发起合作。
            </p>
          )}
        </div>
        <div className="account-welcome-actions">
          {summaryMode === 'admin' ? null : summaryMode === 'reseller' ? (
            <Link to="/reseller" className="btn btn-primary">
              <Store size={17} aria-hidden="true" />
              代理工作台
            </Link>
          ) : isDemander ? (
            <Link to="/account/requests" className="btn btn-primary">
              <Handshake size={17} aria-hidden="true" />
              查看合作申请
            </Link>
          ) : (
            <Link to="/account/requests" className="btn btn-primary">
              <Handshake size={17} aria-hidden="true" />
              查看合作申请
            </Link>
          )}
        </div>
      </div>

      <div className="stat-grid">
        {statCards.map((card) => {
          const CardIcon = card.icon;
          return (
            card.to === '/admin' ? (
              <div className="stat-card stat-card--static" key={card.label}>
                <span className={`stat-icon stat-icon--${card.tone}`} aria-hidden="true">
                  <CardIcon size={20} />
                </span>
                <div>
                  <span className="stat-label">{card.label}</span>
                  <strong>
                    {card.value} <small>{card.unit}</small>
                  </strong>
                  <span className="stat-sub">{card.sub}</span>
                </div>
              </div>
            ) : (
            <Link to={card.to} className="stat-card" key={card.label}>
              <span className={`stat-icon stat-icon--${card.tone}`} aria-hidden="true">
                <CardIcon size={20} />
              </span>
              <div>
                <span className="stat-label">{card.label}</span>
                <strong>
                  {card.value} <small>{card.unit}</small>
                </strong>
                <span className="stat-sub">{card.sub}</span>
              </div>
              <ArrowRight size={16} className="stat-arrow" aria-hidden="true" />
            </Link>
            )
          );
        })}
      </div>

      {quickActions.length > 0 && (
      <div className="quick-action-grid">
        {quickActions.map(({ to, icon: Icon, title, desc }) => (
          <Link to={to} key={title} className="quick-action-card">
            <span className="quick-action-icon" aria-hidden="true">
              <Icon size={20} />
            </span>
            <strong>{title}</strong>
            <span>{desc}</span>
          </Link>
        ))}
      </div>
      )}

      <div className="overview-panels">
        <section className="panel-card overview-panel">
          <div className="panel-card-head panel-card-head--row">
            <div>
              <p className="section-kicker">合作动态</p>
              <h2>最近合作申请</h2>
            </div>
            <Link to="/account/requests" className="section-link">
              全部记录
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          {requests.length === 0 ? (
            <div className="mini-empty">
              <Handshake size={22} aria-hidden="true" />
              <p>
                {isDemander
                  ? '还没有合作申请。浏览号台市场，向合适的资源发起询价。'
                  : '当前账户没有合作记录。'}
              </p>
            </div>
          ) : (
            <div className="overview-list">
              {requests.map((request) => (
                <Link
                  to="/account/requests"
                  className="overview-row"
                  key={request.id}
                >
                  <div className="overview-row-main">
                    <span className="overview-row-badge">
                      {request.buyerId === currentUser.id ? '发起' : '收到'}
                    </span>
                    <div>
                      <strong>{request.resourceName}</strong>
                      <span>
                        {request.buyerId === currentUser.id
                          ? `供给方 ${request.supplierName}`
                          : `需求方 ${request.buyerName}`}{' '}
                        · {request.quantity}
                      </span>
                    </div>
                  </div>
                  <div className="overview-row-side">
                    <span className={cn('status-badge', `status-badge--${requestTone(request.status)}`)}>
                      {REQUEST_STATUS_LABEL[request.status]}
                    </span>
                    <small>{formatShortDate(request.createdAt)}</small>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="panel-card overview-panel">
          <div className="panel-card-head panel-card-head--row">
            <div>
              <p className="section-kicker">消息中心</p>
              <h2>最近通知</h2>
            </div>
            <Link to="/account/notifications" className="section-link">
              查看全部
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          {notifications.length === 0 ? (
            <div className="mini-empty">
              <Bell size={22} aria-hidden="true" />
              <p>暂时没有通知。</p>
            </div>
          ) : (
            <div className="overview-list">
              {notifications.map((notification) => {
                const Icon = notificationIcon(notification.kind);
                return (
                  <Link
                    to="/account/notifications"
                    className={cn('overview-row', !notification.read && 'is-unread')}
                    key={notification.id}
                  >
                    <div className="overview-row-main">
                      <span className="overview-notice-icon" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <div>
                        <strong>{notification.title}</strong>
                        <span>{notification.body}</span>
                      </div>
                    </div>
                    <div className="overview-row-side">
                      {!notification.read && <span className="unread-dot" aria-label="未读" />}
                      <small>{timeAgo(notification.createdAt)}</small>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <RiskNotice compact />
    </div>
  );
}
