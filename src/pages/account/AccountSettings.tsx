import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CircleAlert,
  Copy,
  Handshake,
  Info,
  LockKeyhole,
  LogOut,
  Mail,
  Package,
  Phone,
  RotateCcw,
  ScrollText,
  Send,
  ShieldCheck,
  UserRound,
  Wallet,
} from 'lucide-react';
import {
  AGENT_STATUS_LABEL,
  DEMANDER_CLIENT_TYPES,
  ROLE_PERMISSIONS,
  USER_ROLE_DESCRIPTION,
  USER_ROLE_LABEL,
  type DemanderClientType,
  type UserRole,
} from '../../lib/types';
import { copyText, formatDate, formatShortDate, isTrc20 } from '../../lib/format';
import { getUserAuditLogs } from '../../lib/selectors';
import { useApp } from '../../lib/store';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { cn } from '../../lib/format';

type SettingsSection = 'profile' | 'roles' | 'security' | 'records';

const SETTINGS_SECTIONS: { key: SettingsSection; label: string }[] = [
  { key: 'profile', label: '资料与绑定' },
  { key: 'roles', label: '身份与权限' },
  { key: 'security', label: '安全' },
  { key: 'records', label: '记录与账户' },
];

const ROLE_ICON: Record<UserRole, typeof Package> = {
  supplier: Package,
  demander: Handshake,
  reseller: Building2,
  admin: ShieldCheck,
};

export function AccountSettings() {
  const {
    currentUser,
    state,
    updateProfile,
    changePassword,
    setTwoFactorEnabled,
    activateSelfRole,
    deactivateSelfRole,
    logout,
    resetDemo,
  } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [profile, setProfile] = useState({
    name: currentUser?.name ?? '',
    email: currentUser?.email ?? '',
    phone: currentUser?.phone ?? '',
    telegram: currentUser?.telegram ?? '',
    wallet: currentUser?.wallet ?? '',
    demanderClientType: (currentUser?.demanderClientType ?? '') as DemanderClientType | '',
  });
  const [profileError, setProfileError] = useState('');
  const [passwordForm, setPasswordForm] = useState({
    current: '',
    next: '',
    confirm: '',
  });
  const [passwordError, setPasswordError] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [section, setSection] = useState<SettingsSection>('profile');

  if (!currentUser) return null;
  const agentStatus = currentUser.agentStatus ?? 'none';
  const walletValid = !profile.wallet || isTrc20(profile.wallet);
  const auditLogs = getUserAuditLogs(state, currentUser.id).slice(0, 8);
  const isSupplier = currentUser.roles.includes('supplier');
  const isDemander = currentUser.roles.includes('demander');
  const isReseller = currentUser.roles.includes('reseller');
  const isAdmin = currentUser.roles.includes('admin');

  const toggleSelfRole = (role: 'supplier' | 'demander') => {
    const enabled = currentUser.roles.includes(role);
    const result = enabled ? deactivateSelfRole(role) : activateSelfRole(role);
    if (!result.ok) {
      toast.error(result.error ?? '身份设置失败，请稍后重试。');
      return;
    }
    toast.success(
      enabled
        ? `已移除${USER_ROLE_LABEL[role]}身份`
        : `已开通${USER_ROLE_LABEL[role]}身份`,
    );
  };

  const copyInvite = async () => {
    const ok = await copyText(currentUser.inviteCode);
    if (ok) toast.success('邀请码已复制');
    else toast.error('复制失败，请手动复制');
  };

  const saveProfile = (event: FormEvent) => {
    event.preventDefault();
    setProfileError('');
    const result = updateProfile({
      ...profile,
      demanderClientType: isDemander ? profile.demanderClientType : undefined,
    });
    if (!result.ok) {
      setProfileError(result.error ?? '保存失败，请稍后重试。');
      return;
    }
    toast.success('账户资料已保存');
  };

  const savePassword = (event: FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    if (!passwordForm.current) {
      setPasswordError('请输入当前密码。');
      return;
    }
    if (passwordForm.next.length < 6) {
      setPasswordError('新密码至少需要 6 位。');
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError('两次输入的新密码不一致。');
      return;
    }
    const result = changePassword(passwordForm.current, passwordForm.next);
    if (!result.ok) {
      setPasswordError(result.error ?? '密码修改失败。');
      return;
    }
    toast.success('登录密码已修改');
    setPasswordForm({ current: '', next: '', confirm: '' });
  };

  const confirmReset = () => {
    resetDemo();
    setResetOpen(false);
    toast.success('演示数据已重置');
    navigate('/');
  };

  const handleLogout = () => {
    logout();
    navigate('/');
    toast.info('已退出登录');
  };

  return (
    <div className="account-section">
      <div className="account-section-head">
        <div>
          <p className="section-kicker">账户体系</p>
          <h2>账户设置</h2>
          <p>完善基础资料、Telegram 与 USDT TRC20 钱包绑定，管理登录密码和演示数据。</p>
        </div>
      </div>

      {isSupplier && (!currentUser.telegram || !currentUser.wallet) && (
        <div className="setup-callout setup-callout--compact" role="note">
          <span className="setup-callout-icon" aria-hidden="true">
            <CircleAlert size={19} />
          </span>
          <div>
            <strong>还有绑定项未完成</strong>
            <p>
              {!currentUser.telegram && 'Telegram 未绑定。'}
              {!currentUser.wallet && 'USDT TRC20 钱包未绑定。'}
              完成绑定后才能提交资源上架与提现申请。
            </p>
          </div>
        </div>
      )}

      <div className="settings-section-tabs" role="tablist" aria-label="账户设置分区">
        {SETTINGS_SECTIONS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            id={`settings-tab-${item.key}`}
            aria-selected={section === item.key}
            aria-controls={`settings-pane-${item.key}`}
            className={cn('settings-section-tab', section === item.key && 'is-active')}
            onClick={() => setSection(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {section === 'profile' && (
      <div className="settings-pane" id="settings-pane-profile" role="tabpanel" aria-labelledby="settings-tab-profile">
      <section className="panel-card settings-profile-card">
        <div className="panel-card-head">
          <span className="panel-step-label">PROFILE</span>
          <h2>基础资料与绑定</h2>
          <p>同一账户可同时拥有供给方与需求方身份；钱包用于收益与推荐奖励提现。</p>
        </div>
        {profileError && (
          <div className="form-alert form-alert--error" role="alert">
            {profileError}
          </div>
        )}
        <form className="form-grid" onSubmit={saveProfile} noValidate>
          <label className="field">
            <span className="field-label">
              昵称 <em>*</em>
            </span>
            <span className="input-icon-wrap">
              <UserRound size={17} aria-hidden="true" />
              <input
                className="input input--icon"
                value={profile.name}
                onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                placeholder="用于合作记录与资源展示"
              />
            </span>
          </label>

          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">邮箱</span>
              <span className="input-icon-wrap">
                <Mail size={17} aria-hidden="true" />
                <input
                  className="input input--icon"
                  type="email"
                  value={profile.email}
                  onChange={(event) => setProfile({ ...profile, email: event.target.value })}
                  placeholder="name@example.com"
                />
              </span>
            </label>
            <label className="field">
              <span className="field-label">手机号</span>
              <span className="input-icon-wrap">
                <Phone size={17} aria-hidden="true" />
                <input
                  className="input input--icon"
                  value={profile.phone}
                  onChange={(event) => setProfile({ ...profile, phone: event.target.value })}
                  placeholder="13800001234"
                />
              </span>
            </label>
          </div>

          {isDemander && (
            <label className="field">
              <span className="field-label">
                客户类型
                <span className="field-hint">需求方自选，便于了解对接场景</span>
              </span>
              <select
                className="input"
                value={profile.demanderClientType}
                onChange={(event) =>
                  setProfile({
                    ...profile,
                    demanderClientType: event.target.value as DemanderClientType | '',
                  })
                }
              >
                <option value="">未选择</option>
                {DEMANDER_CLIENT_TYPES.map((item) => (
                  <option value={item.key} key={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
              <span className="field-hint">
                {profile.demanderClientType
                  ? DEMANDER_CLIENT_TYPES.find((item) => item.key === profile.demanderClientType)?.hint
                  : '可选：IP厂商、中转站、台主、大厂直营、私台、散户。'}
              </span>
            </label>
          )}

          <label className="field">
            <span className="field-label">
              Telegram 账号
              <span className="field-hint">用于接收合作与支持信息</span>
            </span>
            <span className="input-icon-wrap">
              <Send size={17} aria-hidden="true" />
              <input
                className="input input--icon"
                value={profile.telegram}
                onChange={(event) => setProfile({ ...profile, telegram: event.target.value })}
                placeholder="@yourname"
              />
            </span>
          </label>

          <label className="field">
            <span className="field-label">
              USDT TRC20 钱包地址
              <span className="field-hint">TRON 网络 · 以 T 开头，共 34 位</span>
            </span>
            <span className="input-icon-wrap input-icon-wrap--wallet">
              <Wallet size={17} aria-hidden="true" />
              <input
                className={cn(
                  'input input--icon input--mono',
                  profile.wallet && !walletValid && 'has-error',
                )}
                value={profile.wallet}
                onChange={(event) => setProfile({ ...profile, wallet: event.target.value.trim() })}
                placeholder="T..."
                spellCheck={false}
                autoComplete="off"
              />
            </span>
            {profile.wallet && !walletValid ? (
              <span className="field-error">
                钱包地址格式不正确：应以 T 开头，共 34 位 TRC20 地址字符。
              </span>
            ) : (
              <span className="field-hint">
                请确认钱包支持 USDT TRC20。收益与推荐奖励均通过该网络结算。
              </span>
            )}
          </label>

          <div className="settings-actions">
            <button type="submit" className="btn btn-primary">
              保存资料
            </button>
            <span className="settings-save-note">
              保存后会立即影响上架、合作与提现流程。
            </span>
          </div>
        </form>
      </section>
      </div>
      )}

      {section === 'roles' && (
      <div className="settings-pane" id="settings-pane-roles" role="tabpanel" aria-labelledby="settings-tab-roles">
      <section className="panel-card settings-roles-card">
        <div className="panel-card-head">
          <span className="panel-step-label">ROLES &amp; PERMISSIONS</span>
          <h2>身份与权限</h2>
          <p>
            同一账户可同时拥有供给方与需求方身份，并按角色访问不同工作台。代理 / Reseller 与管理员角色由平台审核或分配，不能自助开通。
          </p>
        </div>
        <div className="role-management-grid">
          {(['supplier', 'demander', 'reseller', 'admin'] as UserRole[]).map((role) => {
            const Icon = ROLE_ICON[role];
            const enabled = currentUser.roles.includes(role);
            const selfService = role === 'supplier' || role === 'demander';
            return (
              <article className={cn('role-card', enabled && 'is-enabled')} key={role}>
                <div className="role-card-head">
                  <span className={cn('role-card-icon', `role-card-icon--${role}`)} aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <div>
                    <strong>{USER_ROLE_LABEL[role]}</strong>
                    <span className={cn('role-state', enabled && 'is-on')}>
                      {enabled ? '已开通' : selfService ? '未开通' : '平台分配'}
                    </span>
                  </div>
                </div>
                <p>{USER_ROLE_DESCRIPTION[role]}</p>
                <ul className="role-permission-list">
                  {ROLE_PERMISSIONS[role].map((permission) => (
                    <li key={permission}>{permission}</li>
                  ))}
                </ul>
                <div className="role-card-foot">
                  {selfService && (
                    <button
                      type="button"
                      className={cn('btn btn-small', enabled ? 'btn-ghost' : 'btn-primary')}
                      onClick={() => toggleSelfRole(role)}
                    >
                      {enabled ? `移除${USER_ROLE_LABEL[role]}身份` : `开通${USER_ROLE_LABEL[role]}身份`}
                    </button>
                  )}
                  {!selfService && enabled && role === 'reseller' && (
                    <Link to="/reseller" className="btn btn-ghost btn-small">
                      进入代理工作台
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  )}
                  {!selfService && !enabled && (
                    <span className="role-locked-note">
                      {role === 'admin' ? '仅平台管理员可分配' : '需满足供货条件并由管理员审核'}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <p className="role-management-note">
          当前身份：{currentUser.roles.map((role) => USER_ROLE_LABEL[role]).join(' · ')}。移除供给方身份前需先处理其名下资源与提现申请。
        </p>
      </section>
      </div>
      )}

      {section === 'security' && (
      <div className="settings-pane" id="settings-pane-security" role="tabpanel" aria-labelledby="settings-tab-security">
      <section className="panel-card password-card">
        <div className="panel-card-head">
          <span className="panel-step-label">SECURITY</span>
          <h2>修改登录密码</h2>
          <p>建议定期更换密码，不要与其他站点使用相同密码。</p>
        </div>
        {passwordError && (
          <div className="form-alert form-alert--error" role="alert">
            {passwordError}
          </div>
        )}
        <form className="form-grid" onSubmit={savePassword} noValidate>
          <label className="field">
            <span className="field-label">当前密码</span>
            <span className="input-icon-wrap">
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                className="input input--icon"
                type="password"
                value={passwordForm.current}
                onChange={(event) =>
                  setPasswordForm({ ...passwordForm, current: event.target.value })
                }
                placeholder="输入当前登录密码"
                autoComplete="current-password"
              />
            </span>
          </label>
          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">新密码</span>
              <input
                className="input"
                type="password"
                value={passwordForm.next}
                onChange={(event) =>
                  setPasswordForm({ ...passwordForm, next: event.target.value })
                }
                placeholder="至少 6 位"
                autoComplete="new-password"
              />
            </label>
            <label className="field">
              <span className="field-label">确认新密码</span>
              <input
                className="input"
                type="password"
                value={passwordForm.confirm}
                onChange={(event) =>
                  setPasswordForm({ ...passwordForm, confirm: event.target.value })
                }
                placeholder="再次输入"
                autoComplete="new-password"
              />
            </label>
          </div>
          <button type="submit" className="btn btn-ghost">
            更新密码
          </button>
        </form>
      </section>
      <section className="panel-card security-toggle-card">
        <div className="panel-card-head">
          <span className="panel-step-label">2FA · OPTIONAL</span>
          <h2>提现二次验证</h2>
          <p>
            开启后，申请提现时需要额外输入 6 位动态验证码。生产环境应对接 TOTP 或短信验证服务；演示环境使用固定验证码。
          </p>
        </div>
        <div className="security-toggle-row">
          <div>
            <strong>{currentUser.twoFactorEnabled ? '已开启' : '未开启'}</strong>
            <span>演示验证码：123456</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!currentUser.twoFactorEnabled}
            className={`toggle-switch ${currentUser.twoFactorEnabled ? 'is-on' : ''}`}
            onClick={() => {
              const next = !currentUser.twoFactorEnabled;
              const result = setTwoFactorEnabled(next);
              if (!result.ok) {
                toast.error(result.error ?? '设置失败，请稍后重试。');
                return;
              }
              toast.success(next ? '已开启提现二次验证' : '已关闭提现二次验证');
            }}
            aria-label={currentUser.twoFactorEnabled ? '关闭提现二次验证' : '开启提现二次验证'}
          >
            <span aria-hidden="true" />
          </button>
        </div>
      </section>
      </div>
      )}

      {section === 'records' && (
      <div className="settings-pane" id="settings-pane-records" role="tabpanel" aria-labelledby="settings-tab-records">
      <section className="panel-card account-meta-card">
        <div className="panel-card-head">
          <span className="panel-step-label">ACCOUNT</span>
          <h2>账户信息</h2>
        </div>
        <dl className="account-meta-list">
          <div>
            <dt>账户角色</dt>
            <dd>
              <span className="mini-tag">供给方</span>
              <span className="mini-tag">需求方</span>
            </dd>
          </div>
          <div>
            <dt>我的邀请码</dt>
            <dd>
              <code>{currentUser.inviteCode}</code>
              <button type="button" className="text-link" onClick={copyInvite}>
                <Copy size={13} aria-hidden="true" />
                复制
              </button>
            </dd>
          </div>
          <div>
            <dt>注册时间</dt>
            <dd>{formatShortDate(currentUser.createdAt)}</dd>
          </div>
          <div>
            <dt>代理 / Reseller</dt>
            <dd>
              <span className="status-badge status-badge--muted">
                {AGENT_STATUS_LABEL[agentStatus]}
              </span>
            </dd>
          </div>
          <div>
            <dt>钱包状态</dt>
            <dd>
              {currentUser.wallet ? (
                <span className="status-badge status-badge--success">
                  <ShieldCheck size={13} aria-hidden="true" />
                  已绑定
                </span>
              ) : (
                <span className="status-badge status-badge--warning">未绑定</span>
              )}
            </dd>
          </div>
        </dl>
      </section>
      <section className="panel-card audit-log-card">
        <div className="panel-card-head panel-card-head--row">
          <div>
            <span className="panel-step-label">AUDIT TRAIL</span>
            <h2>最近操作日志</h2>
            <p>记录关键账户操作，便于核对与安全审计。</p>
          </div>
          <span className="table-header-badge">
            <ScrollText size={14} aria-hidden="true" />
            最近 {auditLogs.length} 条
          </span>
        </div>
        {auditLogs.length === 0 ? (
          <p className="audit-empty">暂无操作日志。上架资源、发起合作或申请提现后会记录在这里。</p>
        ) : (
          <div className="audit-log-list">
            {auditLogs.map((log) => (
              <div className="audit-log-row" key={log.id}>
                <span className="audit-log-dot" aria-hidden="true" />
                <div>
                  <strong>{log.action}</strong>
                  <span>{log.detail}</span>
                </div>
                <time dateTime={log.createdAt}>{formatDate(log.createdAt)}</time>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="panel-card settings-logout-card">
        <div className="panel-card-head">
          <span className="panel-step-label">SESSION</span>
          <h2>登录状态</h2>
        </div>
        <div className="settings-danger-actions">
          <button type="button" className="btn btn-ghost" onClick={handleLogout}>
            <LogOut size={16} aria-hidden="true" />
            退出登录
          </button>
        </div>
      </section>
      <section className="panel-card settings-danger-card settings-danger-card--separated">
        <div className="panel-card-head">
          <span className="panel-step-label">DANGER ZONE · DEMO DATA</span>
          <h2>重置演示数据</h2>
          <p>危险操作：重置后，当前浏览器中的账号、资源、合作申请、收益、提现与通知都会恢复到初始演示数据，并退出登录。此操作不可撤销。</p>
        </div>
        <div className="settings-danger-actions">
          <button
            type="button"
            className="btn btn-danger-ghost"
            onClick={() => setResetOpen(true)}
          >
            <RotateCcw size={16} aria-hidden="true" />
            重置演示数据
          </button>
        </div>
        <p className="account-registered-count">
          当前浏览器共有 {state.users.length} 个演示账户。
        </p>
      </section>
      </div>
      )}

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="重置演示数据"
        eyebrow="恢复初始状态"
        size="sm"
        footer={
          <div className="modal-form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setResetOpen(false)}>
              取消
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmReset}>
              <RotateCcw size={15} aria-hidden="true" />
              确认重置
            </button>
          </div>
        }
      >
        <p className="confirm-text">
          重置后，当前浏览器中的账号、资源、合作申请、收益、提现与通知都会恢复到初始演示数据，并退出登录。此操作不可撤销。
        </p>
      </Modal>
    </div>
  );
}
