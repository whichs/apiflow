import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CheckCheck,
  Gift,
  Handshake,
  Megaphone,
  Wallet,
} from 'lucide-react';
import type { Notification } from '../../lib/types';
import { cn, timeAgo } from '../../lib/format';
import { getUserNotifications, getUnreadCount } from '../../lib/selectors';
import { useApp } from '../../lib/store';

const iconFor = (kind: Notification['kind']) => {
  if (kind === 'request') return Handshake;
  if (kind === 'settlement') return Wallet;
  if (kind === 'referral') return Gift;
  return Megaphone;
};

const toneFor = (kind: Notification['kind']) => {
  if (kind === 'request') return 'blue';
  if (kind === 'settlement') return 'green';
  if (kind === 'referral') return 'amber';
  return 'teal';
};

export function AccountNotifications() {
  const { currentUser, state, markNotificationRead, markAllNotificationsRead } = useApp();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (!currentUser) return null;
  const all = getUserNotifications(state, currentUser.id);
  const unreadCount = getUnreadCount(state, currentUser.id);
  const notifications = filter === 'unread' ? all.filter((n) => !n.read) : all;

  const open = (notification: Notification) => {
    markNotificationRead(notification.id);
    if (notification.link) navigate(notification.link);
  };

  const markAll = () => {
    if (unreadCount === 0) return;
    markAllNotificationsRead();
  };

  return (
    <div className="account-section">
      <div className="account-section-head">
        <div>
          <p className="section-kicker">消息中心</p>
          <h2>通知</h2>
          <p>合作申请、收益结算、推荐奖励与平台公告会在这里集中通知。</p>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={markAll}
          disabled={unreadCount === 0}
        >
          <CheckCheck size={16} aria-hidden="true" />
          全部标为已读
        </button>
      </div>

      <div className="notification-toolbar">
        <div className="segmented-control">
          <button
            type="button"
            className={filter === 'all' ? 'is-active' : ''}
            onClick={() => setFilter('all')}
          >
            全部 {all.length}
          </button>
          <button
            type="button"
            className={filter === 'unread' ? 'is-active' : ''}
            onClick={() => setFilter('unread')}
          >
            未读 {unreadCount}
          </button>
        </div>
        <span className="notification-toolbar-note">
          点击通知可标记已读并跳转到相关页面。
        </span>
      </div>

      {notifications.length === 0 ? (
        <div className="empty-state empty-state--small">
          <span className="empty-icon" aria-hidden="true">
            <Bell size={28} />
          </span>
          <h2>{filter === 'unread' ? '没有未读通知' : '还没有通知'}</h2>
          <p>
            {filter === 'unread'
              ? '所有通知都已读。新的合作与结算动态会出现在这里。'
              : '开始浏览资源或上架资源后，相关动态会通知你。'}
          </p>
          {filter === 'unread' && (
            <button type="button" className="btn btn-primary" onClick={() => setFilter('all')}>
              查看全部通知
            </button>
          )}
        </div>
      ) : (
        <div className="notification-list">
          {notifications.map((notification) => {
            const Icon = iconFor(notification.kind);
            return (
              <button
                type="button"
                className={cn('notification-item', !notification.read && 'is-unread')}
                key={notification.id}
                onClick={() => open(notification)}
              >
                <span
                  className={cn(
                    'notification-icon',
                    `notification-icon--${toneFor(notification.kind)}`,
                  )}
                  aria-hidden="true"
                >
                  <Icon size={19} />
                </span>
                <div className="notification-copy">
                  <div className="notification-title-row">
                    <strong>{notification.title}</strong>
                    {!notification.read && <span className="unread-dot" aria-label="未读" />}
                  </div>
                  <p>{notification.body}</p>
                  <span className="notification-time">{timeAgo(notification.createdAt)}</span>
                </div>
                {notification.link && (
                  <ArrowRight size={17} className="notification-arrow" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
