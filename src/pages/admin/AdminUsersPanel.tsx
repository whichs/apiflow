import { useMemo, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  CalendarClock,
  CircleAlert,
  Eye,
  KeyRound,
  Mail,
  Pencil,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AGENT_STATUS_LABEL,
  USER_ROLE_DESCRIPTION,
  USER_ROLE_LABEL,
  type User,
  type UserRole,
} from '../../lib/types';
import { cn, formatDate, formatShortDate } from '../../lib/format';
import { getUserAuditLogs, getUserById } from '../../lib/selectors';
import { useApp } from '../../lib/store';
import { ruleTexts, selectRules } from '../../lib/siteContent';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';

interface UserFormState {
  name: string;
  email: string;
  phone: string;
  telegram: string;
  wallet: string;
  password: string;
  roles: UserRole[];
  status: User['status'];
  resellerMarkup: string;
}

const emptyForm = (): UserFormState => ({
  name: '',
  email: '',
  phone: '',
  telegram: '',
  wallet: '',
  password: '',
  roles: ['demander'],
  status: 'active',
  resellerMarkup: '10',
});

const formFromUser = (user: User): UserFormState => ({
  name: user.name,
  email: user.email,
  phone: user.phone,
  telegram: user.telegram,
  wallet: user.wallet,
  password: '',
  roles: [...user.roles],
  status: user.status,
  resellerMarkup: String(user.resellerMarkup ?? 10),
});

const roleTone = (role: UserRole) => {
  if (role === 'supplier') return 'role-chip--blue';
  if (role === 'demander') return 'role-chip--teal';
  if (role === 'reseller') return 'role-chip--violet';
  return 'role-chip--amber';
};

export function AdminUsersPanel() {
  const {
    state,
    currentUser,
    adminCreateUser,
    adminUpdateUser,
    adminDeleteUser,
  } = useApp();
  const rt = ruleTexts(selectRules(state));
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');
  const [detailUserId, setDetailUserId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<UserFormState>(emptyForm);
  const [createError, setCreateError] = useState('');
  const [edit, setEdit] = useState<{ userId: string; form: UserFormState } | null>(null);
  const [editError, setEditError] = useState('');
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState('');

  if (!currentUser) return null;

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.users.filter((user) => {
      if (roleFilter !== 'all' && !user.roles.includes(roleFilter)) return false;
      if (statusFilter !== 'all' && user.status !== statusFilter) return false;
      if (!q) return true;
      return [user.name, user.email, user.phone, user.telegram, user.inviteCode]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [state.users, query, roleFilter, statusFilter]);

  const detailUser = detailUserId ? getUserById(state, detailUserId) : null;
  const editingUser = edit ? getUserById(state, edit.userId) : null;
  const deleteUser = deleteUserId ? getUserById(state, deleteUserId) : null;

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = { all: state.users.length };
    for (const role of ['supplier', 'demander', 'reseller', 'admin'] as UserRole[]) {
      counts[role] = state.users.filter((u) => u.roles.includes(role)).length;
    }
    return counts;
  }, [state.users]);

  const statusCounts = useMemo(
    () => ({
      all: state.users.length,
      active: state.users.filter((u) => u.status === 'active').length,
      disabled: state.users.filter((u) => u.status === 'disabled').length,
    }),
    [state.users],
  );

  const openCreate = () => {
    setCreateError('');
    setCreateForm(emptyForm());
    setCreateOpen(true);
  };

  const closeCreate = () => {
    setCreateOpen(false);
    setCreateError('');
  };

  const submitCreate = (event: FormEvent) => {
    event.preventDefault();
    setCreateError('');
    const result = adminCreateUser({
      name: createForm.name,
      email: createForm.email,
      phone: createForm.phone,
      password: createForm.password,
      telegram: createForm.telegram,
      wallet: createForm.wallet,
      roles: createForm.roles,
      status: createForm.status,
    });
    if (!result.ok) {
      setCreateError(result.error ?? '创建用户失败。');
      return;
    }
    toast.success('用户已创建');
    closeCreate();
  };

  const openEdit = (user: User) => {
    setEditError('');
    setEdit({ userId: user.id, form: formFromUser(user) });
    setDetailUserId(null);
  };

  const closeEdit = () => {
    setEdit(null);
    setEditError('');
  };

  const submitEdit = (event: FormEvent) => {
    event.preventDefault();
    if (!edit) return;
    setEditError('');
    const result = adminUpdateUser(edit.userId, {
      name: edit.form.name,
      email: edit.form.email,
      phone: edit.form.phone,
      telegram: edit.form.telegram,
      wallet: edit.form.wallet,
      roles: edit.form.roles,
      status: edit.form.status,
      password: edit.form.password || undefined,
      resellerMarkup: edit.form.roles.includes('reseller')
        ? Number(edit.form.resellerMarkup)
        : undefined,
    });
    if (!result.ok) {
      setEditError(result.error ?? '保存用户失败。');
      return;
    }
    toast.success('用户资料已保存');
    closeEdit();
  };

  const confirmDelete = () => {
    if (!deleteUserId) return;
    setDeleteError('');
    const result = adminDeleteUser(deleteUserId);
    if (!result.ok) {
      setDeleteError(result.error ?? '删除用户失败。');
      return;
    }
    toast.success('用户及其关联数据已删除');
    setDeleteUserId(null);
    setDetailUserId(null);
  };

  const deleteImpact = deleteUser
    ? {
        resources: state.resources.filter((r) => r.ownerId === deleteUser.id).length,
        requests: state.requests.filter(
          (r) => r.buyerId === deleteUser.id || r.supplierId === deleteUser.id,
        ).length,
        usage: state.usage.filter((u) => u.ownerId === deleteUser.id).length,
        withdrawals: state.withdrawals.filter((w) => w.userId === deleteUser.id).length,
        referrals: state.referrals.filter(
          (r) => r.referrerId === deleteUser.id || r.inviteeId === deleteUser.id,
        ).length,
        notifications: state.notifications.filter((n) => n.userId === deleteUser.id).length,
        agents: state.agentApplications.filter((a) => a.userId === deleteUser.id).length,
      }
    : null;

  const detailAudit = detailUser
    ? getUserAuditLogs(state, detailUser.id).slice(0, 6)
    : [];

  return (
    <>
      <section className="panel-card admin-panel">
        <div className="admin-toolbar admin-users-toolbar">
          <div>
            <span className="panel-step-label">USER MANAGEMENT</span>
            <h2>用户与角色管理</h2>
            <p>支持新增、查看、编辑、删除用户，并可调整角色、启停状态与重置登录密码。</p>
          </div>
          <div className="admin-toolbar-actions">
            <label className="search-field search-field--compact admin-search">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">搜索用户</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索昵称、邮箱、手机号、Telegram"
              />
            </label>
            <button type="button" className="btn btn-primary btn-small" onClick={openCreate}>
              <UserPlus size={15} aria-hidden="true" />
              新增用户
            </button>
          </div>
        </div>

        <div className="admin-user-filters">
          <div className="filter-chips">
            {(
              [
                { key: 'all', label: `全部 ${statusCounts.all}` },
                { key: 'active', label: `正常 ${statusCounts.active}` },
                { key: 'disabled', label: `已停用 ${statusCounts.disabled}` },
              ] as { key: 'all' | 'active' | 'disabled'; label: string }[]
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                className={cn('chip-button', statusFilter === item.key && 'is-active')}
                onClick={() => setStatusFilter(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="select-field select-field--compact">
            <span className="sr-only">按角色筛选</span>
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value as UserRole | 'all')}
            >
              <option value="all">全部角色</option>
              {(['supplier', 'demander', 'reseller', 'admin'] as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  {USER_ROLE_LABEL[role]}（{roleCounts[role] ?? 0}）
                </option>
              ))}
            </select>
          </label>
          <span className="admin-user-count">
            显示 <strong>{filteredUsers.length}</strong> / {state.users.length} 位用户
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table admin-table admin-table--users">
            <thead>
              <tr>
                <th scope="col">用户</th>
                <th scope="col">联系方式</th>
                <th scope="col">角色</th>
                <th scope="col">状态</th>
                <th scope="col">最近登录</th>
                <th scope="col">资源</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="admin-user-cell">
                      <span className="avatar avatar--tiny" aria-hidden="true">
                        {user.name.slice(0, 1)}
                      </span>
                      <div>
                        <strong>{user.name}</strong>
                        <span>
                          {user.inviteCode}
                          {user.id === currentUser.id ? ' · 当前账户' : ''}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="admin-contact-cell">
                      <span>{user.email || '—'}</span>
                      <small>{user.phone || '—'}</small>
                    </div>
                  </td>
                  <td>
                    <div className="chip-row">
                      {user.roles.map((role) => (
                        <span className={cn('role-chip', roleTone(role))} key={role}>
                          {USER_ROLE_LABEL[role]}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <span
                      className={cn(
                        'status-badge',
                        user.status === 'active' ? 'status-badge--success' : 'status-badge--danger',
                      )}
                    >
                      <span className="status-dot" aria-hidden="true" />
                      {user.status === 'active' ? '正常' : '已停用'}
                    </span>
                  </td>
                  <td>
                    <span className="table-date">
                      {user.lastLoginAt ? formatShortDate(user.lastLoginAt) : '从未登录'}
                    </span>
                  </td>
                  <td>{state.resources.filter((r) => r.ownerId === user.id).length}</td>
                  <td>
                    <div className="table-actions admin-user-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => setDetailUserId(user.id)}
                      >
                        <Eye size={13} aria-hidden="true" />
                        详情
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => openEdit(user)}
                      >
                        <Pencil size={13} aria-hidden="true" />
                        编辑
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs admin-delete-btn"
                        onClick={() => {
                          setDeleteError('');
                          setDeleteUserId(user.id);
                        }}
                        disabled={user.id === currentUser.id}
                        title={user.id === currentUser.id ? '不能删除当前登录账户' : '删除用户'}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="table-empty">
                      <Users size={22} aria-hidden="true" />
                      <p>没有匹配的用户。可以调整筛选条件或新增用户。</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={createOpen}
        onClose={closeCreate}
        title="新增用户"
        eyebrow="管理员创建账户"
        size="md"
        footer={
          <div className="modal-form-actions">
            <button type="button" className="btn btn-ghost" onClick={closeCreate}>
              取消
            </button>
            <button type="submit" form="admin-create-user-form" className="btn btn-primary">
              <UserPlus size={15} aria-hidden="true" />
              创建用户
            </button>
          </div>
        }
      >
        <form id="admin-create-user-form" className="form-grid" onSubmit={submitCreate} noValidate>
          {createError && (
            <div className="form-alert form-alert--error" role="alert">
              {createError}
            </div>
          )}
          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">
                昵称 <em>*</em>
              </span>
              <input
                className="input"
                value={createForm.name}
                onChange={(event) => setCreateForm({ ...createForm, name: event.target.value })}
                placeholder="用户显示名称"
              />
            </label>
            <label className="field">
              <span className="field-label">
                初始密码 <em>*</em>
                <span className="field-hint">至少 6 位</span>
              </span>
              <input
                className="input"
                type="text"
                value={createForm.password}
                onChange={(event) => setCreateForm({ ...createForm, password: event.target.value })}
                placeholder="设置登录密码"
                autoComplete="new-password"
              />
            </label>
          </div>
          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">邮箱</span>
              <span className="input-icon-wrap">
                <Mail size={16} aria-hidden="true" />
                <input
                  className="input input--icon"
                  type="email"
                  value={createForm.email}
                  onChange={(event) => setCreateForm({ ...createForm, email: event.target.value })}
                  placeholder="name@example.com"
                />
              </span>
            </label>
            <label className="field">
              <span className="field-label">手机号</span>
              <span className="input-icon-wrap">
                <Phone size={16} aria-hidden="true" />
                <input
                  className="input input--icon"
                  value={createForm.phone}
                  onChange={(event) => setCreateForm({ ...createForm, phone: event.target.value })}
                  placeholder="13800001234"
                />
              </span>
            </label>
          </div>
          <p className="field-hint">邮箱和手机号至少填写一项，用于登录与联系。</p>
          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">Telegram</span>
              <span className="input-icon-wrap">
                <Send size={16} aria-hidden="true" />
                <input
                  className="input input--icon"
                  value={createForm.telegram}
                  onChange={(event) =>
                    setCreateForm({ ...createForm, telegram: event.target.value })
                  }
                  placeholder="@username"
                />
              </span>
            </label>
            <label className="field">
              <span className="field-label">USDT TRC20 钱包</span>
              <span className="input-icon-wrap">
                <Wallet size={16} aria-hidden="true" />
                <input
                  className="input input--icon input--mono"
                  value={createForm.wallet}
                  onChange={(event) => setCreateForm({ ...createForm, wallet: event.target.value })}
                  placeholder="T...（选填）"
                />
              </span>
            </label>
          </div>
          <div className="field">
            <span className="field-label">
              用户角色 <em>*</em>
            </span>
            <div className="admin-role-options">
              {(['supplier', 'demander', 'reseller', 'admin'] as UserRole[]).map((role) => (
                <label
                  className={cn(
                    'admin-role-option',
                    createForm.roles.includes(role) && 'is-checked',
                  )}
                  key={role}
                >
                  <input
                    type="checkbox"
                    checked={createForm.roles.includes(role)}
                    onChange={() =>
                      setCreateForm({
                        ...createForm,
                        roles: createForm.roles.includes(role)
                          ? createForm.roles.filter((item) => item !== role)
                          : [...createForm.roles, role],
                      })
                    }
                  />
                  <span>
                    <strong>{USER_ROLE_LABEL[role]}</strong>
                    <small>{USER_ROLE_DESCRIPTION[role]}</small>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="field-label">账户状态</span>
            <div className="segmented-control">
              <button
                type="button"
                className={createForm.status === 'active' ? 'is-active' : ''}
                onClick={() => setCreateForm({ ...createForm, status: 'active' })}
              >
                正常使用
              </button>
              <button
                type="button"
                className={createForm.status === 'disabled' ? 'is-active' : ''}
                onClick={() => setCreateForm({ ...createForm, status: 'disabled' })}
              >
                停用账户
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!edit && !!editingUser}
        onClose={closeEdit}
        title="编辑用户"
        eyebrow={editingUser ? `${editingUser.name} · ${editingUser.email || editingUser.phone}` : undefined}
        size="md"
        footer={
          <div className="modal-form-actions">
            <button type="button" className="btn btn-ghost" onClick={closeEdit}>
              取消
            </button>
            <button type="submit" form="admin-edit-user-form" className="btn btn-primary">
              保存修改
            </button>
          </div>
        }
      >
        {edit && editingUser && (
          <form id="admin-edit-user-form" className="form-grid" onSubmit={submitEdit} noValidate>
            {editError && (
              <div className="form-alert form-alert--error" role="alert">
                {editError}
              </div>
            )}
            <div className="form-row form-row--two">
              <label className="field">
                <span className="field-label">
                  昵称 <em>*</em>
                </span>
                <input
                  className="input"
                  value={edit.form.name}
                  onChange={(event) =>
                    setEdit({ ...edit, form: { ...edit.form, name: event.target.value } })
                  }
                />
              </label>
              <label className="field">
                <span className="field-label">
                  重置密码
                  <span className="field-hint">留空则不修改</span>
                </span>
                <input
                  className="input"
                  type="text"
                  value={edit.form.password}
                  onChange={(event) =>
                    setEdit({ ...edit, form: { ...edit.form, password: event.target.value } })
                  }
                  placeholder="输入新密码（至少 6 位）"
                  autoComplete="new-password"
                />
              </label>
            </div>
            <div className="form-row form-row--two">
              <label className="field">
                <span className="field-label">邮箱</span>
                <span className="input-icon-wrap">
                  <Mail size={16} aria-hidden="true" />
                  <input
                    className="input input--icon"
                    type="email"
                    value={edit.form.email}
                    onChange={(event) =>
                      setEdit({ ...edit, form: { ...edit.form, email: event.target.value } })
                    }
                    placeholder="name@example.com"
                  />
                </span>
              </label>
              <label className="field">
                <span className="field-label">手机号</span>
                <span className="input-icon-wrap">
                  <Phone size={16} aria-hidden="true" />
                  <input
                    className="input input--icon"
                    value={edit.form.phone}
                    onChange={(event) =>
                      setEdit({ ...edit, form: { ...edit.form, phone: event.target.value } })
                    }
                    placeholder="13800001234"
                  />
                </span>
              </label>
            </div>
            <div className="form-row form-row--two">
              <label className="field">
                <span className="field-label">Telegram</span>
                <span className="input-icon-wrap">
                  <Send size={16} aria-hidden="true" />
                  <input
                    className="input input--icon"
                    value={edit.form.telegram}
                    onChange={(event) =>
                      setEdit({ ...edit, form: { ...edit.form, telegram: event.target.value } })
                    }
                    placeholder="@username"
                  />
                </span>
              </label>
              <label className="field">
                <span className="field-label">USDT TRC20 钱包</span>
                <span className="input-icon-wrap">
                  <Wallet size={16} aria-hidden="true" />
                  <input
                    className="input input--icon input--mono"
                    value={edit.form.wallet}
                    onChange={(event) =>
                      setEdit({ ...edit, form: { ...edit.form, wallet: event.target.value } })
                    }
                    placeholder="T...（选填）"
                  />
                </span>
              </label>
            </div>
            <div className="field">
              <span className="field-label">
                用户角色 <em>*</em>
              </span>
              <div className="admin-role-options">
                {(['supplier', 'demander', 'reseller', 'admin'] as UserRole[]).map((role) => (
                  <label
                    className={cn(
                      'admin-role-option',
                      edit.form.roles.includes(role) && 'is-checked',
                    )}
                    key={role}
                  >
                    <input
                      type="checkbox"
                      checked={edit.form.roles.includes(role)}
                      onChange={() =>
                        setEdit({
                          ...edit,
                          form: {
                            ...edit.form,
                            roles: edit.form.roles.includes(role)
                              ? edit.form.roles.filter((item) => item !== role)
                              : [...edit.form.roles, role],
                          },
                        })
                      }
                    />
                    <span>
                      <strong>{USER_ROLE_LABEL[role]}</strong>
                      <small>{USER_ROLE_DESCRIPTION[role]}</small>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            {edit.form.roles.includes('reseller') && (
              <label className="field">
                <span className="field-label">
                  代理加价比例
                  <span className="field-hint">{rt.resellerMarkupMin} – {rt.resellerMarkupMax}</span>
                </span>
                <span className="input-with-unit">
                  <input
                    className="input"
                    inputMode="decimal"
                    value={edit.form.resellerMarkup}
                    onChange={(event) =>
                      setEdit({
                        ...edit,
                        form: { ...edit.form, resellerMarkup: event.target.value },
                      })
                    }
                  />
                  <span>%</span>
                </span>
              </label>
            )}
            <div className="field">
              <span className="field-label">账户状态</span>
              <div className="segmented-control">
                <button
                  type="button"
                  className={edit.form.status === 'active' ? 'is-active' : ''}
                  onClick={() => setEdit({ ...edit, form: { ...edit.form, status: 'active' } })}
                >
                  正常使用
                </button>
                <button
                  type="button"
                  className={edit.form.status === 'disabled' ? 'is-active' : ''}
                  onClick={() => setEdit({ ...edit, form: { ...edit.form, status: 'disabled' } })}
                >
                  停用账户
                </button>
              </div>
              <span className="field-hint">
                停用后该用户将无法登录；管理员不能停用当前登录账户，也不能移除自己的管理员角色。
              </span>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={!!detailUser}
        onClose={() => setDetailUserId(null)}
        title="用户详情"
        eyebrow={detailUser ? `${detailUser.name} · ${detailUser.id}` : undefined}
        size="lg"
        footer={
          detailUser ? (
            <div className="modal-form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setDetailUserId(null)}>
                关闭
              </button>
              <button
                type="button"
                className="btn btn-danger-ghost"
                onClick={() => {
                  setDeleteError('');
                  setDeleteUserId(detailUser.id);
                }}
                disabled={detailUser.id === currentUser.id}
              >
                <Trash2 size={15} aria-hidden="true" />
                删除用户
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openEdit(detailUser)}
              >
                <Pencil size={15} aria-hidden="true" />
                编辑用户
              </button>
            </div>
          ) : undefined
        }
      >
        {detailUser && (
          <div className="admin-user-detail">
            <div className="admin-detail-head">
              <span className="avatar avatar--large" aria-hidden="true">
                {detailUser.name.slice(0, 1)}
              </span>
              <div>
                <strong>{detailUser.name}</strong>
                <div className="chip-row">
                  {detailUser.roles.map((role) => (
                    <span className={cn('role-chip', roleTone(role))} key={role}>
                      {USER_ROLE_LABEL[role]}
                    </span>
                  ))}
                  <span
                    className={cn(
                      'status-badge',
                      detailUser.status === 'active'
                        ? 'status-badge--success'
                        : 'status-badge--danger',
                    )}
                  >
                    <span className="status-dot" aria-hidden="true" />
                    {detailUser.status === 'active' ? '正常' : '已停用'}
                  </span>
                </div>
              </div>
            </div>

            <div className="admin-detail-stats">
              <div>
                <span>资源</span>
                <strong>{state.resources.filter((r) => r.ownerId === detailUser.id).length}</strong>
              </div>
              <div>
                <span>合作申请</span>
                <strong>
                  {
                    state.requests.filter(
                      (r) => r.buyerId === detailUser.id || r.supplierId === detailUser.id,
                    ).length
                  }
                </strong>
              </div>
              <div>
                <span>收益明细</span>
                <strong>{state.usage.filter((u) => u.ownerId === detailUser.id).length}</strong>
              </div>
              <div>
                <span>提现记录</span>
                <strong>
                  {state.withdrawals.filter((w) => w.userId === detailUser.id).length}
                </strong>
              </div>
            </div>

            <div className="admin-detail-grid">
              <div className="admin-detail-card">
                <h3>
                  <Mail size={15} aria-hidden="true" />
                  联系方式与绑定
                </h3>
                <dl>
                  <div>
                    <dt>邮箱</dt>
                    <dd>{detailUser.email || '—'}</dd>
                  </div>
                  <div>
                    <dt>手机号</dt>
                    <dd>{detailUser.phone || '—'}</dd>
                  </div>
                  <div>
                    <dt>Telegram</dt>
                    <dd>{detailUser.telegram || '未绑定'}</dd>
                  </div>
                  <div>
                    <dt>USDT TRC20 钱包</dt>
                    <dd>{detailUser.wallet || '未绑定'}</dd>
                  </div>
                </dl>
              </div>
              <div className="admin-detail-card">
                <h3>
                  <ShieldCheck size={15} aria-hidden="true" />
                  账户状态与设置
                </h3>
                <dl>
                  <div>
                    <dt>注册时间</dt>
                    <dd>{formatDate(detailUser.createdAt)}</dd>
                  </div>
                  <div>
                    <dt>最近登录</dt>
                    <dd>
                      {detailUser.lastLoginAt ? formatDate(detailUser.lastLoginAt) : '从未登录'}
                    </dd>
                  </div>
                  <div>
                    <dt>邀请码</dt>
                    <dd>{detailUser.inviteCode}</dd>
                  </div>
                  <div>
                    <dt>二次验证</dt>
                    <dd>{detailUser.twoFactorEnabled ? '已开启' : '未开启'}</dd>
                  </div>
                  <div>
                    <dt>代理 / Reseller</dt>
                    <dd>
                      {AGENT_STATUS_LABEL[detailUser.agentStatus ?? 'none']}
                      {detailUser.roles.includes('reseller')
                        ? ` · 加价 ${detailUser.resellerMarkup ?? 0}%`
                        : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>邀请人</dt>
                    <dd>
                      {detailUser.referredBy
                        ? getUserById(state, detailUser.referredBy)?.name ?? '已删除用户'
                        : '无'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="admin-detail-card">
              <h3>
                <CalendarClock size={15} aria-hidden="true" />
                最近操作记录
              </h3>
              {detailAudit.length === 0 ? (
                <p className="audit-empty">该用户暂无操作记录。</p>
              ) : (
                <div className="audit-log-list">
                  {detailAudit.map((log) => (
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
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!deleteUser}
        onClose={() => setDeleteUserId(null)}
        title="删除用户"
        eyebrow={deleteUser ? `${deleteUser.name} · ${deleteUser.email || deleteUser.phone}` : undefined}
        size="sm"
        footer={
          <div className="modal-form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteUserId(null)}>
              取消
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmDelete}>
              <Trash2 size={15} aria-hidden="true" />
              确认删除
            </button>
          </div>
        }
      >
        {deleteUser && deleteImpact && (
          <div className="form-grid">
            {deleteError && (
              <div className="form-alert form-alert--error" role="alert">
                {deleteError}
              </div>
            )}
            <div className="form-alert form-alert--error">
              <CircleAlert size={16} aria-hidden="true" />
              此操作不可撤销，用户将无法再次登录，且以下关联数据会被一并清理：
            </div>
            <ul className="admin-delete-impact">
              <li>资源：{deleteImpact.resources} 个</li>
              <li>合作申请：{deleteImpact.requests} 条</li>
              <li>收益明细：{deleteImpact.usage} 条</li>
              <li>提现记录：{deleteImpact.withdrawals} 条</li>
              <li>邀请 / 推荐记录：{deleteImpact.referrals} 条</li>
              <li>站内通知：{deleteImpact.notifications} 条</li>
              <li>代理申请：{deleteImpact.agents} 条</li>
            </ul>
            <div className="form-info-note">
              <KeyRound size={15} aria-hidden="true" />
              操作日志会保留用于审计；被删除用户的名称会在日志中保留快照。
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
