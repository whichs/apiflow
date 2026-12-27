import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Clock3,
  Handshake,
  Inbox,
  Send,
  MoreHorizontal,
  UserRound,
  X,
} from 'lucide-react';
import {
  REQUEST_STATUS_LABEL,
  type CooperationRequest,
} from '../../lib/types';
import { formatDate, formatShortDate, timeAgo, cn } from '../../lib/format';
import { getIncomingRequests, getOutgoingRequests } from '../../lib/selectors';
import { useApp } from '../../lib/store';
import { useToast } from '../../components/Toast';


function RowActionsMenu({
  label,
  children,
}: {
  label: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="row-actions-menu" ref={ref}>
      <button
        type="button"
        className="row-actions-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="row-actions-pop" role="menu">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

const tone = (status: CooperationRequest['status']) => {
  if (status === 'pending') return 'warning';
  if (status === 'confirmed') return 'info';
  if (status === 'rejected') return 'danger';
  return 'success';
};

export function AccountRequests() {
  const { currentUser, state, respondRequest } = useApp();
  const toast = useToast();
  const [tab, setTab] = useState<'incoming' | 'outgoing'>(() =>
    currentUser?.roles.includes('supplier') ? 'incoming' : 'outgoing',
  );
  const [statusFilter, setStatusFilter] = useState<'all' | CooperationRequest['status']>('all');

  if (!currentUser) return null;
  const canSupply = currentUser.roles.includes('supplier');
  const canDemand = currentUser.roles.includes('demander');
  const effectiveTab: 'incoming' | 'outgoing' =
    tab === 'incoming' && !canSupply ? 'outgoing' : tab === 'outgoing' && !canDemand ? 'incoming' : tab;
  const isAdmin = currentUser.roles.includes('admin');

  if (!canSupply && !canDemand) {
    return (
      <div className="account-section">
        <div className="empty-state empty-state--small">
          <span className="empty-icon" aria-hidden="true">
            <Handshake size={28} />
          </span>
          <h2>当前账户没有合作相关身份</h2>
          <p>
            管理员账户不参与合作申请。如需体验需求方或供给方流程，可在账户设置中开通对应身份，或使用对应角色账号。
          </p>
          <div className="empty-actions">
            <Link to="/account/settings" className="btn btn-ghost">
              身份与权限设置
            </Link>
          </div>
        </div>
      </div>
    );
  }
  const incoming = getIncomingRequests(state, currentUser.id);
  const outgoing = getOutgoingRequests(state, currentUser.id);
  const list = effectiveTab === 'incoming' ? incoming : outgoing;
  const visibleList = list.filter((request) => statusFilter === 'all' || request.status === statusFilter);
  const statusFilters: { key: 'all' | CooperationRequest['status']; label: string }[] = [
    { key: 'all', label: '全部' },
    { key: 'pending', label: REQUEST_STATUS_LABEL.pending },
    { key: 'confirmed', label: REQUEST_STATUS_LABEL.confirmed },
    { key: 'rejected', label: REQUEST_STATUS_LABEL.rejected },
    { key: 'completed', label: REQUEST_STATUS_LABEL.completed },
  ];
  const pendingIncoming = incoming.filter((r) => r.status === 'pending').length;
  const pendingOutgoing = outgoing.filter((r) => r.status === 'pending').length;

  const respond = (request: CooperationRequest, status: 'confirmed' | 'rejected') => {
    const result = respondRequest(request.id, status);
    if (!result.ok) {
      toast.error(result.error ?? '操作失败，请稍后重试。');
      return;
    }
    toast.success(status === 'confirmed' ? '已确认合作，并通知需求方' : '已婉拒该合作申请');
  };

  return (
    <div className="account-section">
      <div className="account-section-head">
        <div>
          <p className="section-kicker">匹配与对接</p>
          <h2>合作申请</h2>
          <p>查看收到与发起的询价 / 合作申请。确认后系统会通知对方，所有记录保存在此。</p>
        </div>
      </div>

      <div className="request-tabs" role="tablist" aria-label="合作申请类型">
        {canSupply && (
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'incoming'}
            className={cn('request-tab', effectiveTab === 'incoming' && 'is-active')}
            onClick={() => setTab('incoming')}
          >
            <Inbox size={17} aria-hidden="true" />
            收到的申请
            <span>{incoming.length}</span>
            {pendingIncoming > 0 && <em>{pendingIncoming} 待确认</em>}
          </button>
        )}
        {canDemand && (
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'outgoing'}
            className={cn('request-tab', effectiveTab === 'outgoing' && 'is-active')}
            onClick={() => setTab('outgoing')}
          >
            <Send size={17} aria-hidden="true" />
            我发起的
            <span>{outgoing.length}</span>
            {pendingOutgoing > 0 && <em>{pendingOutgoing} 待确认</em>}
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="empty-state empty-state--small">
          <span className="empty-icon" aria-hidden="true">
            <Handshake size={28} />
          </span>
          <h2>{effectiveTab === 'incoming' ? '暂时没有收到合作申请' : '还没有发起过合作'}</h2>
          <p>
            {effectiveTab === 'incoming'
              ? '资源被更多需求方看到后，合作申请会出现在这里。'
              : '浏览号台市场，找到合适的号台或 API 额度后发起合作或询价。'}
          </p>
          <Link to={effectiveTab === 'incoming' ? '/supplier/list' : '/market'} className="btn btn-primary">
            {effectiveTab === 'incoming' ? '上架更多资源' : '去号台市场'}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="account-table-card">
          <div className="account-table-toolbar">
            <div className="filter-chips" role="group" aria-label="按状态筛选合作申请">
              {statusFilters.map((item) => {
                const count =
                  item.key === 'all'
                    ? list.length
                    : list.filter((request) => request.status === item.key).length;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={cn('chip-button', statusFilter === item.key && 'is-active')}
                    onClick={() => setStatusFilter(item.key)}
                  >
                    {item.label} {count}
                  </button>
                );
              })}
            </div>
            <span className="account-table-count">
              显示 <strong>{visibleList.length}</strong> / {list.length} 条
            </span>
          </div>
          <div className="table-wrap">
            <table className="data-table account-compact-table account-compact-table--requests">
              <thead>
                <tr>
                  <th scope="col">{effectiveTab === 'incoming' ? '需求方' : '供给方'}</th>
                  <th scope="col">资源</th>
                  <th scope="col">期望数量</th>
                  <th scope="col">目标报价</th>
                  <th scope="col">联系方式</th>
                  <th scope="col">提交时间</th>
                  <th scope="col">状态</th>
                  <th scope="col">操作</th>
                </tr>
              </thead>
              <tbody>
                {visibleList.map((request) => (
                  <tr key={request.id}>
                    <td>{effectiveTab === 'incoming' ? request.buyerName : request.supplierName}</td>
                    <td>
                      <Link to={`/resources/${request.resourceId}`} className="account-table-link">
                        {request.resourceName}
                      </Link>
                      <span className="account-table-sub">
                        {request.resourceKind === 'api' ? 'API 额度' : '跑付号台'} · {request.channel}
                      </span>
                      {request.note && <span className="account-table-desc">备注：{request.note}</span>}
                    </td>
                    <td>{request.quantity}</td>
                    <td>{request.targetPrice || '接受当前报价'}</td>
                    <td>{request.contact}</td>
                    <td>
                      <span className="table-date">{formatDate(request.createdAt)}</span>
                      <span className="account-table-sub">{timeAgo(request.createdAt)}</span>
                    </td>
                    <td>
                      <span className={cn('status-badge', `status-badge--${tone(request.status)}`)}>
                        <span className="status-dot" aria-hidden="true" />
                        {REQUEST_STATUS_LABEL[request.status]}
                      </span>
                      <span className="account-table-desc">
                        {request.status === 'pending' &&
                          (effectiveTab === 'incoming'
                            ? '请在核对资源、报价与结算条件后处理该申请。'
                            : '等待供给方确认，结果会通过通知中心告知。')}
                        {request.status === 'confirmed' && '已确认合作，请通过联系方式继续沟通履约细节。'}
                        {request.status === 'rejected' && '对方已婉拒本次申请，你可以继续浏览其他资源。'}
                        {request.status === 'completed' && '合作已完成，记录保留在账户中。'}
                      </span>
                    </td>
                    <td>
                      <RowActionsMenu label={`${request.resourceName} 的操作`}>
                        {(close) => (
                          <>
                            <Link
                              to={`/resources/${request.resourceId}`}
                              role="menuitem"
                              className="row-actions-item"
                              onClick={close}
                            >
                              查看资源
                            </Link>
                            {effectiveTab === 'incoming' && request.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="row-actions-item"
                                  onClick={() => {
                                    close();
                                    respond(request, 'confirmed');
                                  }}
                                >
                                  <Check size={14} aria-hidden="true" />
                                  确认合作
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="row-actions-item"
                                  onClick={() => {
                                    close();
                                    respond(request, 'rejected');
                                  }}
                                >
                                  <X size={14} aria-hidden="true" />
                                  婉拒
                                </button>
                              </>
                            )}
                          </>
                        )}
                      </RowActionsMenu>
                    </td>
                  </tr>
                ))}
                {visibleList.length === 0 && (
                  <tr>
                    <td colSpan={8}>
                      <div className="table-empty">
                        <p>当前筛选条件下没有合作申请。</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
