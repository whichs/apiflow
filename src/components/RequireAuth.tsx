import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { USER_ROLE_LABEL, type UserRole } from '../lib/types';
import { useApp } from '../lib/store';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { currentUser } = useApp();
  const location = useLocation();
  if (!currentUser) {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return <>{children}</>;
}

export function AuthRedirect({ children }: { children: ReactNode }) {
  const { currentUser } = useApp();
  const location = useLocation();
  if (currentUser) {
    const params = new URLSearchParams(location.search);
    const next = params.get('next');
    const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/account';
    return <Navigate to={target} replace />;
  }
  return <>{children}</>;
}

export function RoleGate({ role, children }: { role: UserRole; children: ReactNode }) {
  const { currentUser } = useApp();
  if (!currentUser) return null;
  if (!currentUser.roles.includes(role)) return <RoleRequired role={role} />;
  return <>{children}</>;
}

function RoleRequired({ role }: { role: UserRole }) {
  const { currentUser } = useApp();
  const currentLabels = currentUser
    ? currentUser.roles.map((item) => USER_ROLE_LABEL[item]).join('、')
    : '未登录';
  return (
    <section className="section role-required-section">
      <div className="container empty-state role-required">
        <span className="empty-icon" aria-hidden="true">
          <LockKeyhole size={30} />
        </span>
        <p className="section-kicker">权限不足</p>
        <h1>需要「{USER_ROLE_LABEL[role]}」身份</h1>
        <p>
          当前账户的角色为：{currentLabels}。此页面仅对已开通「{USER_ROLE_LABEL[role]}」身份的用户开放。
          {role === 'supplier' && '你可以在账户设置中自助开通供给方身份。'}
          {role === 'admin' && '管理员角色由平台运营方分配，不能自助开通。'}
        </p>
        <div className="empty-actions">
          <Link to="/account/settings" className="btn btn-primary">
            前往身份与权限设置
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link to="/market" className="btn btn-ghost">
            返回号台市场
          </Link>
        </div>
      </div>
    </section>
  );
}
