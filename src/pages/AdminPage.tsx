import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Ban,
  CheckCircle2,
  Clock3,
  Database,
  Layers3,
  PlayCircle,
  ScrollText,
  Tags,
  ShieldCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  REQUEST_STATUS_LABEL,
  USER_ROLE_LABEL,
  WITHDRAWAL_STATUS_LABEL,
  type UserRole,
} from '../lib/types';
import { cn, formatDate, formatMoney, maskWallet } from '../lib/format';
import { getUserById } from '../lib/selectors';
import { useApp } from '../lib/store';
import { AdminUsersPanel } from './admin/AdminUsersPanel';
import { AdminOwnDataPanel } from './admin/AdminOwnDataPanel';
import { AdminRatingTagsPanel } from './admin/AdminRatingTagsPanel';
import { useToast } from '../components/Toast';

type AdminTab = 'overview' | 'users' | 'resources' | 'owned' | 'ratings' | 'withdrawals' | 'agents' | 'audit';
type ResourceFilter = 'all' | 'review' | 'live' | 'paused';

const TABS: { key: AdminTab; label: string; icon: typeof ShieldCheck }[] = [
  { key: 'overview', label: '运营概览', icon: ShieldCheck },
  { key: 'users', label: '用户管理', icon: Users },
  { key: 'resources', label: '资源审核与风控', icon: Layers3 },
  { key: 'owned', label: '平台自有数据', icon: Database },
  { key: 'ratings', label: '评级标签', icon: Tags },
  { key: 'withdrawals', label: '提现审核', icon: Wallet },
  { key: 'agents', label: '代理申请', icon: BadgeCheck },
  { key: 'audit', label: '风控与日志', icon: ScrollText },
];

const roleTone = (role: UserRole) => {
  if (role === 'supplier') return 'role-chip--blue';
  if (role === 'demander') return 'role-chip--teal';
  if (role === 'reseller') return 'role-chip--violet';
  return 'role-chip--amber';
};

const resourceStatusLabel = (status: string) => {
  if (status === 'collecting') return '收量中';
  if (status === 'open') return '开放报价';
  if (status === 'review') return '审核中';
  if (status === 'paused') return '已暂停';
  return status;
};

export function AdminPage() {
  const {
    state,
    currentUser,
    adminModerateResource,
    adminProcessWithdrawal,
    adminProcessAgentApplication,
  } = useApp();
  const toast = useToast();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [resourceFilter, setResourceFilter] = useState<ResourceFilter>('all');

  const pendingResources = state.resources.filter((r) => r.status === 'review').length;
  const liveResources = state.resources.filter(
    (r) => r.status === 'collecting' || r.status === 'open',
  ).length;
  const pausedResources = state.resources.filter((r) => r.status === 'paused').length;
  const pendingWithdrawals = state.withdrawals.filter((w) => w.status === 'processing').length;
  const pendingAgents = state.agentApplications.filter((a) => a.status === 'pending').length;
  const roleCounts = useMemo(
    () =>
      (['supplier', 'demander', 'reseller', 'admin'] as UserRole[]).map((role) => ({
        role,
        count: state.users.filter((u) => u.roles.includes(role)).length,
      })),
    [state.users],
  );

  const filteredResources = useMemo(() => {
    const order: Record<string, number> = { review: 0, paused: 1, collecting: 2, open: 3 };
    return [...state.resources]
      .filter((r) => {
        if (resourceFilter === 'all') return true;
        if (resourceFilter === 'live') return r.status === 'collecting' || r.status === 'open';
        return r.status === resourceFilter;
      })
      .sort((a, b) => (order[a.status] ?? 4) - (order[b.status] ?? 4));
  }, [state.resources, resourceFilter]);

  const sortedWithdrawals = useMemo(() => {
    const order: Record<string, number> = { processing: 0, completed: 1, rejected: 2 };
    return [...state.withdrawals].sort(
      (a, b) =>
        (order[a.status] ?? 3) - (order[b.status] ?? 3) ||
        +new Date(b.createdAt) - +new Date(a.createdAt),
    );
  }, [state.withdrawals]);

  const sortedAgents = useMemo(() => {
    const order: Record<string, number> = { pending: 0, approved: 1, rejected: 2 };
    return [...state.agentApplications].sort(
      (a, b) =>
        (order[a.status] ?? 3) - (order[b.status] ?? 3) ||
        +new Date(b.createdAt) - +new Date(a.createdAt),
    );
  }, [state.agentApplications]);

  const recentLogs = useMemo(
    () =>
      [...state.auditLogs]
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        .slice(0, 80),
    [state.auditLogs],
  );

  if (!currentUser) return null;

  const moderateResource = (
    resourceId: string,
    action: 'approve' | 'reject' | 'takedown' | 'restore',
  ) => {
    const result = adminModerateResource(resourceId, action);
    if (!result.ok) toast.error(result.error ?? '资源操作失败');
    else toast.success('资源状态已更新，并已通知供给方');
  };

  const processWithdrawal = (withdrawalId: string, decision: 'approve' | 'reject') => {
    const result = adminProcessWithdrawal(withdrawalId, decision);
    if (!result.ok) toast.error(result.error ?? '提现处理失败');
    else toast.success(decision === 'approve' ? '提现已标记到账' : '提现申请已驳回');
  };

  const processAgent = (applicationId: string, decision: 'approve' | 'reject') => {
    const result = adminProcessAgentApplication(applicationId, decision);
    if (!result.ok) toast.error(result.error ?? '代理申请处理失败');
    else toast.success(decision === 'approve' ? '代理申请已通过' : '代理申请已驳回');
  };

  const totalUsers = state.users.length;
  const livePct = totalUsers ? Math.round((liveResources / Math.max(state.resources.length, 1)) * 100) : 0;

  return (
    <section className="admin-page">
      <div className="container">
        <div className="admin-hero">
          <div>
            <p className="section-kicker">平台运营中心</p>
            <h1>管理后台</h1>
            <p>
              管理用户账户（新增 / 详情 / 编辑 / 删除）、角色和启停状态，审核资源、提现与代理申请，查看平台数据统计与操作日志。当前登录：{currentUser.name}（管理员）。
            </p>
          </div>
          <div className="admin-hero-badge">
            <ShieldCheck size={22} aria-hidden="true" />
            <div>
              <strong>管理员权限</strong>
              <span>审核 · 风控 · 用户与数据管理</span>
            </div>
          </div>
        </div>

        <div className="admin-tabs" role="tablist" aria-label="管理后台导航">
          {TABS.map(({ key, label, icon: Icon }) => {
            const badge =
              key === 'resources'
                ? pendingResources
                : key === 'withdrawals'
                  ? pendingWithdrawals
                  : key === 'agents'
                    ? pendingAgents
                    : 0;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={cn('admin-tab', tab === key && 'is-active')}
                onClick={() => setTab(key)}
              >
                <Icon size={17} aria-hidden="true" />
                {label}
                {badge > 0 && <span className="admin-tab-badge">{badge}</span>}
              </button>
            );
          })}
        </div>

        {tab === 'overview' && (
          <div className="admin-panel-stack">
            <div className="stat-grid stat-grid--admin">
              <div className="stat-card stat-card--static">
                <span className="stat-icon stat-icon--blue" aria-hidden="true">
                  <Users size={20} />
                </span>
                <div>
                  <span className="stat-label">注册用户</span>
                  <strong>
                    {totalUsers} <small>人</small>
                  </strong>
                  <span className="stat-sub">
                    {state.users.filter((u) => u.status === 'disabled').length} 个停用 ·{' '}
                    {roleCounts.find((r) => r.role === 'admin')?.count ?? 0} 个管理员
                  </span>
                </div>
              </div>
              <div className="stat-card stat-card--static">
                <span className="stat-icon stat-icon--teal" aria-hidden="true">
                  <Layers3 size={20} />
                </span>
                <div>
                  <span className="stat-label">资源总数</span>
                  <strong>
                    {state.resources.length} <small>个</small>
                  </strong>
                  <span className="stat-sub">
                    公开 {liveResources} 个（{livePct}%）· 审核 {pendingResources} 个
                  </span>
                </div>
              </div>
              <div className="stat-card stat-card--static">
                <span className="stat-icon stat-icon--green" aria-hidden="true">
                  <Wallet size={20} />
                </span>
                <div>
                  <span className="stat-label">合作申请</span>
                  <strong>
                    {state.requests.length} <small>条</small>
                  </strong>
                  <span className="stat-sub">
                    待确认 {state.requests.filter((r) => r.status === 'pending').length} 条
                  </span>
                </div>
              </div>
              <div className="stat-card stat-card--static">
                <span className="stat-icon stat-icon--amber" aria-hidden="true">
                  <Clock3 size={20} />
                </span>
                <div>
                  <span className="stat-label">待审资源</span>
                  <strong>
                    {pendingResources} <small>个</small>
                  </strong>
                  <span className="stat-sub">需管理员通过或驳回</span>
                </div>
              </div>
              <div className="stat-card stat-card--static">
                <span className="stat-icon stat-icon--blue" aria-hidden="true">
                  <Wallet size={20} />
                </span>
                <div>
                  <span className="stat-label">待处理提现</span>
                  <strong>
                    {pendingWithdrawals} <small>笔</small>
                  </strong>
                  <span className="stat-sub">
                    金额 {formatMoney(state.withdrawals.filter((w) => w.status === 'processing').reduce((s, w) => s + w.amount, 0))} USDT
                  </span>
                </div>
              </div>
              <div className="stat-card stat-card--static">
                <span className="stat-icon stat-icon--green" aria-hidden="true">
                  <BadgeCheck size={20} />
                </span>
                <div>
                  <span className="stat-label">待审代理</span>
                  <strong>
                    {pendingAgents} <small>份</small>
                  </strong>
                  <span className="stat-sub">
                    已开通代理 {roleCounts.find((r) => r.role === 'reseller')?.count ?? 0} 人
                  </span>
                </div>
              </div>
            </div>

            <div className="admin-overview-grid">
              <section className="panel-card admin-panel">
                <div className="panel-card-head">
                  <span className="panel-step-label">ROLE DISTRIBUTION</span>
                  <h2>用户角色分布</h2>
                  <p>同一用户可同时拥有多个角色，因此各角色人数总和不等于用户总数。</p>
                </div>
                <div className="admin-bar-list">
                  {roleCounts.map(({ role, count }) => (
                    <div className="admin-bar-row" key={role}>
                      <div className="admin-bar-head">
                        <span className={cn('role-chip', roleTone(role))}>
                          {USER_ROLE_LABEL[role]}
                        </span>
                        <strong>{count} 人</strong>
                      </div>
                      <div className="admin-bar-track">
                        <span style={{ width: `${totalUsers ? (count / totalUsers) * 100 : 0}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="panel-card admin-panel">
                <div className="panel-card-head">
                  <span className="panel-step-label">RESOURCE HEALTH</span>
                  <h2>资源状态分布</h2>
                  <p>审核与风控会实时影响资源在前台的展示状态。</p>
                </div>
                <div className="admin-status-list">
                  <div>
                    <span className="status-badge status-badge--success">
                      <span className="status-dot" aria-hidden="true" />
                      公开资源
                    </span>
                    <strong>{liveResources}</strong>
                  </div>
                  <div>
                    <span className="status-badge status-badge--warning">
                      <span className="status-dot" aria-hidden="true" />
                      待审核
                    </span>
                    <strong>{pendingResources}</strong>
                  </div>
                  <div>
                    <span className="status-badge status-badge--muted">
                      <span className="status-dot" aria-hidden="true" />
                      已暂停
                    </span>
                    <strong>{pausedResources}</strong>
                  </div>
                  <div>
                    <span className="status-badge status-badge--info">
                      <span className="status-dot" aria-hidden="true" />
                      合作申请
                    </span>
                    <strong>{state.requests.length}</strong>
                  </div>
                </div>
                <div className="admin-quick-links">
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setTab('resources')}>
                    去审核资源
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setTab('withdrawals')}>
                    查看提现队列
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </section>
            </div>

            <section className="panel-card admin-panel">
              <div className="panel-card-head panel-card-head--row">
                <div>
                  <span className="panel-step-label">RECENT ACTIVITY</span>
                  <h2>最近操作日志</h2>
                </div>
                <button type="button" className="section-link" onClick={() => setTab('audit')}>
                  查看全部
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
              {recentLogs.length === 0 ? (
                <p className="audit-empty">暂无操作日志。</p>
              ) : (
                <div className="audit-log-list">
                  {recentLogs.slice(0, 6).map((log) => {
                    const user = getUserById(state, log.userId);
                    return (
                      <div className="audit-log-row" key={log.id}>
                        <span className="audit-log-dot" aria-hidden="true" />
                        <div>
                          <strong>
                            {log.action}
                            <span className="admin-log-user">{log.userName ?? user?.name ?? '系统'}</span>
                          </strong>
                          <span>{log.detail}</span>
                        </div>
                        <time dateTime={log.createdAt}>{formatDate(log.createdAt)}</time>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'users' && <AdminUsersPanel />}

        {tab === 'owned' && <AdminOwnDataPanel />}
      {tab === 'ratings' && <AdminRatingTagsPanel />}

        {tab === 'resources' && (
          <div className="admin-panel-stack">
            <section className="panel-card admin-panel">
              <div className="admin-toolbar">
                <div>
                  <span className="panel-step-label">RESOURCE REVIEW</span>
                  <h2>资源审核与风控</h2>
                  <p>通过审核后资源即上架；驳回或下架后资源进入暂停状态，不再展示在号台市场。</p>
                </div>
                <div className="filter-chips">
                  {(
                    [
                      { key: 'all', label: '全部' },
                      { key: 'review', label: `待审核 ${pendingResources}` },
                      { key: 'live', label: `已上架 ${liveResources}` },
                      { key: 'paused', label: `已暂停 ${pausedResources}` },
                    ] as { key: ResourceFilter; label: string }[]
                  ).map((item) => (
                    <button
                      type="button"
                      key={item.key}
                      className={cn('chip-button', resourceFilter === item.key && 'is-active')}
                      onClick={() => setResourceFilter(item.key)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table admin-table admin-table--wide">
                  <thead>
                    <tr>
                      <th scope="col">资源</th>
                      <th scope="col">类型 / 渠道</th>
                      <th scope="col">供给方</th>
                      <th scope="col">报价</th>
                      <th scope="col">更新时间</th>
                      <th scope="col">状态</th>
                      <th scope="col">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResources.map((resource) => {
                      const owner = getUserById(state, resource.ownerId);
                      return (
                        <tr key={resource.id}>
                          <td>
                            <div className="admin-resource-cell">
                              <strong>{resource.name}</strong>
                              <span>
                                <Link to={`/resources/${resource.id}`}>
                                  查看详情
                                  <ArrowRight size={12} aria-hidden="true" />
                                </Link>
                              </span>
                            </div>
                          </td>
                          <td>
                            {resource.kind === 'api' ? 'API 额度' : '跑付号台'} · {resource.channel}
                          </td>
                          <td>{owner ? `${owner.name}` : resource.ownerName || '平台'}</td>
                          <td>
                            {resource.kind === 'api'
                              ? `${resource.quotes[0]?.amount} USDT`
                              : resource.quotes
                                  .map((q) => `${q.amount} / 刀`)
                                  .join(' · ')}
                          </td>
                          <td>
                            <span className="table-date">{resource.updatedLabel}</span>
                          </td>
                          <td>
                            <span
                              className={cn(
                                'status-badge',
                                resource.status === 'review'
                                  ? 'status-badge--warning'
                                  : resource.status === 'paused'
                                    ? 'status-badge--muted'
                                    : resource.status === 'collecting'
                                      ? 'status-badge--success'
                                      : 'status-badge--info',
                              )}
                            >
                              <span className="status-dot" aria-hidden="true" />
                              {resourceStatusLabel(resource.status)}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              {resource.status === 'review' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-xs"
                                    onClick={() => moderateResource(resource.id, 'approve')}
                                  >
                                    <CheckCircle2 size={13} aria-hidden="true" />
                                    通过
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-xs"
                                    onClick={() => moderateResource(resource.id, 'reject')}
                                  >
                                    <XCircle size={13} aria-hidden="true" />
                                    驳回
                                  </button>
                                </>
                              )}
                              {(resource.status === 'collecting' || resource.status === 'open') && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-xs"
                                  onClick={() => moderateResource(resource.id, 'takedown')}
                                >
                                  <Ban size={13} aria-hidden="true" />
                                  下架
                                </button>
                              )}
                              {resource.status === 'paused' && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-xs"
                                  onClick={() => moderateResource(resource.id, 'restore')}
                                >
                                  <PlayCircle size={13} aria-hidden="true" />
                                  恢复上架
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredResources.length === 0 && (
                      <tr>
                        <td colSpan={7}>
                          <div className="table-empty">
                            <Layers3 size={22} aria-hidden="true" />
                            <p>当前筛选条件下没有资源。</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'withdrawals' && (
          <div className="admin-panel-stack">
            <section className="panel-card admin-panel">
              <div className="admin-toolbar">
                <div>
                  <span className="panel-step-label">WITHDRAWAL REVIEW</span>
                  <h2>提现审核</h2>
                  <p>核对金额与收款钱包后确认到账或驳回。驳回后金额会退回用户可提现余额。</p>
                </div>
                <span className="table-header-badge">
                  <Clock3 size={14} aria-hidden="true" />
                  待处理 {pendingWithdrawals} 笔
                </span>
              </div>
              <div className="table-wrap">
                <table className="data-table admin-table admin-table--wide">
                  <thead>
                    <tr>
                      <th scope="col">申请时间</th>
                      <th scope="col">用户</th>
                      <th scope="col">类型</th>
                      <th scope="col">金额（USDT）</th>
                      <th scope="col">收款钱包</th>
                      <th scope="col">参考号</th>
                      <th scope="col">状态</th>
                      <th scope="col">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedWithdrawals.map((withdrawal) => {
                      const user = getUserById(state, withdrawal.userId);
                      return (
                        <tr key={withdrawal.id}>
                          <td>
                            <span className="table-date">{formatDate(withdrawal.createdAt)}</span>
                          </td>
                          <td>
                            <div className="admin-resource-cell">
                              <strong>{user?.name ?? '未知用户'}</strong>
                              <span>{user?.email || user?.phone}</span>
                            </div>
                          </td>
                          <td>{withdrawal.type === 'earnings' ? '收益提现' : '推荐奖励'}</td>
                          <td>
                            <strong className="table-earning">{formatMoney(withdrawal.amount)}</strong>
                          </td>
                          <td>
                            <code className="wallet-inline" title={withdrawal.wallet}>
                              {maskWallet(withdrawal.wallet)}
                            </code>
                          </td>
                          <td>
                            <span className="table-ref">{withdrawal.reference}</span>
                          </td>
                          <td>
                            <span
                              className={cn(
                                'status-badge',
                                withdrawal.status === 'processing'
                                  ? 'status-badge--warning'
                                  : withdrawal.status === 'completed'
                                    ? 'status-badge--success'
                                    : 'status-badge--danger',
                              )}
                            >
                              <span className="status-dot" aria-hidden="true" />
                              {WITHDRAWAL_STATUS_LABEL[withdrawal.status]}
                            </span>
                          </td>
                          <td>
                            {withdrawal.status === 'processing' ? (
                              <div className="table-actions">
                                <button
                                  type="button"
                                  className="btn btn-primary btn-xs"
                                  onClick={() => processWithdrawal(withdrawal.id, 'approve')}
                                >
                                  <CheckCircle2 size={13} aria-hidden="true" />
                                  确认到账
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-xs"
                                  onClick={() => processWithdrawal(withdrawal.id, 'reject')}
                                >
                                  <XCircle size={13} aria-hidden="true" />
                                  驳回
                                </button>
                              </div>
                            ) : (
                              <span className="table-date">
                                {withdrawal.processedAt ? formatDate(withdrawal.processedAt) : '—'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {sortedWithdrawals.length === 0 && (
                      <tr>
                        <td colSpan={8}>
                          <div className="table-empty">
                            <Wallet size={22} aria-hidden="true" />
                            <p>还没有提现记录。</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'agents' && (
          <div className="admin-panel-stack">
            <section className="panel-card admin-panel">
              <div className="admin-toolbar">
                <div>
                  <span className="panel-step-label">RESELLER APPLICATIONS</span>
                  <h2>代理申请审核</h2>
                  <p>通过后用户将获得代理 / Reseller 角色，并可使用独立站点、代理加价与客户管理。</p>
                </div>
                <span className="table-header-badge">
                  <BadgeCheck size={14} aria-hidden="true" />
                  待审核 {pendingAgents} 份
                </span>
              </div>
              {sortedAgents.length === 0 ? (
                <div className="table-empty">
                  <BadgeCheck size={22} aria-hidden="true" />
                  <p>还没有代理申请。</p>
                </div>
              ) : (
                <div className="admin-agent-list">
                  {sortedAgents.map((application) => {
                    const user = getUserById(state, application.userId);
                    const status =
                      application.status === 'pending'
                        ? { label: '待审核', tone: 'warning' }
                        : application.status === 'approved'
                          ? { label: '已通过', tone: 'success' }
                          : { label: '已驳回', tone: 'danger' };
                    return (
                      <article className="admin-agent-card" key={application.id}>
                        <header>
                          <div>
                            <span className="table-date">{formatDate(application.createdAt)}</span>
                            <h3>
                              {application.siteName}
                              <span className={cn('status-badge', `status-badge--${status.tone}`)}>
                                {status.label}
                              </span>
                            </h3>
                            <p>
                              {user?.name ?? '未知用户'} · {user?.email || user?.phone} ·{' '}
                              {application.telegram}
                            </p>
                          </div>
                        </header>
                        {application.note && <p className="admin-agent-note">{application.note}</p>}
                        <footer>
                          <span className="admin-agent-meta">
                            已绑定客户：
                            {state.users.filter((u) => u.referredBy === application.userId).length} 人
                          </span>
                          {application.status === 'pending' && (
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                onClick={() => processAgent(application.id, 'approve')}
                              >
                                <CheckCircle2 size={13} aria-hidden="true" />
                                通过申请
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs"
                                onClick={() => processAgent(application.id, 'reject')}
                              >
                                <XCircle size={13} aria-hidden="true" />
                                驳回申请
                              </button>
                            </div>
                          )}
                        </footer>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'audit' && (
          <div className="admin-panel-stack">
            <section className="panel-card admin-panel">
              <div className="admin-toolbar">
                <div>
                  <span className="panel-step-label">AUDIT &amp; RISK</span>
                  <h2>风控与操作日志</h2>
                  <p>记录登录、上架、合作、提现、审核与角色调整等关键操作，用于安全审计。</p>
                </div>
                <span className="table-header-badge">
                  <ScrollText size={14} aria-hidden="true" />
                  最近 {recentLogs.length} 条
                </span>
              </div>
              {recentLogs.length === 0 ? (
                <p className="audit-empty">暂无操作日志。</p>
              ) : (
                <div className="audit-log-list">
                  {recentLogs.map((log) => {
                    const user = getUserById(state, log.userId);
                    return (
                      <div className="audit-log-row" key={log.id}>
                        <span className="audit-log-dot" aria-hidden="true" />
                        <div>
                          <strong>
                            {log.action}
                            <span className="admin-log-user">{log.userName ?? user?.name ?? '系统'}</span>
                          </strong>
                          <span>{log.detail}</span>
                        </div>
                        <time dateTime={log.createdAt}>{formatDate(log.createdAt)}</time>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

    </section>
  );
}
