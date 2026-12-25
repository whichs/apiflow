import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Clock3,
  Handshake,
  Inbox,
  Send,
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
        <div className="request-list">
          {list.map((request) => (
            <article className="request-card" key={request.id}>
              <header className="request-card-head">
                <div>
                  <span className="request-direction">
                    {effectiveTab === 'incoming' ? (
                      <>
                        <UserRound size={14} aria-hidden="true" />
                        来自 {request.buyerName}
                      </>
                    ) : (
                      <>
                        <Send size={14} aria-hidden="true" />
                        发给 {request.supplierName}
                      </>
                    )}
                  </span>
                  <h3>
                    <Link to={`/resources/${request.resourceId}`}>{request.resourceName}</Link>
                  </h3>
                  <p>
                    {request.resourceKind === 'api' ? 'API 额度' : '跑付号台'} · {request.channel} ·{' '}
                    {timeAgo(request.createdAt)}
                  </p>
                </div>
                <span className={cn('status-badge', `status-badge--${tone(request.status)}`)}>
                  <span className="status-dot" aria-hidden="true" />
                  {REQUEST_STATUS_LABEL[request.status]}
                </span>
              </header>

              <dl className="request-info-grid">
                <div>
                  <dt>期望数量</dt>
                  <dd>{request.quantity}</dd>
                </div>
                <div>
                  <dt>目标报价</dt>
                  <dd>{request.targetPrice || '接受当前报价'}</dd>
                </div>
                <div>
                  <dt>联系方式</dt>
                  <dd>{request.contact}</dd>
                </div>
                <div>
                  <dt>提交时间</dt>
                  <dd>{formatDate(request.createdAt)}</dd>
                </div>
              </dl>

              {request.note && (
                <div className="request-note">
                  <span>备注</span>
                  <p>{request.note}</p>
                </div>
              )}

              <footer className="request-card-foot">
                <span className="request-status-note">
                  {request.status === 'pending' && (
                    <>
                      <Clock3 size={14} aria-hidden="true" />
                      {effectiveTab === 'incoming'
                        ? '请在核对资源、报价与结算条件后处理该申请。'
                        : '等待供给方确认，结果会通过通知中心告知。'}
                    </>
                  )}
                  {request.status === 'confirmed' && (
                    <>
                      <Check size={14} aria-hidden="true" />
                      已确认合作，请通过上方联系方式继续沟通履约细节。
                    </>
                  )}
                  {request.status === 'rejected' && (
                    <>
                      <X size={14} aria-hidden="true" />
                      对方已婉拒本次申请，你可以继续浏览其他资源。
                    </>
                  )}
                  {request.status === 'completed' && (
                    <>
                      <Check size={14} aria-hidden="true" />
                      合作已完成，记录保留在账户中。
                    </>
                  )}
                </span>
                {effectiveTab === 'incoming' && request.status === 'pending' && (
                  <div className="request-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      onClick={() => respond(request, 'rejected')}
                    >
                      婉拒
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={() => respond(request, 'confirmed')}
                    >
                      <Check size={15} aria-hidden="true" />
                      确认合作
                    </button>
                  </div>
                )}
                {effectiveTab === 'outgoing' && (
                  <Link to={`/resources/${request.resourceId}`} className="btn btn-ghost btn-small">
                    查看资源
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                )}
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
