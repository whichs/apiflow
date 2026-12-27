import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Pencil,
  PauseCircle,
  PlayCircle,
  MoreHorizontal,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  STATUS_LABEL,
  STATUS_TONE,
  type Resource,
  type ResourceStatus,
} from '../../data/resources';
import {
  cn,
  formatDate,
  formatPrice,
  formatRate,
  nowISO,
} from '../../lib/format';
import { getUserResources } from '../../lib/selectors';
import { useApp } from '../../lib/store';
import { Modal } from '../../components/Modal';
import { PlatformIcon } from '../../components/PlatformIcon';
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

interface EditState {
  id: string;
  quotes: { label: string; amount: string; unit: string }[];
  description: string;
}

export function AccountResources() {
  const { currentUser, state, updateResource, removeResource } = useApp();
  const toast = useToast();
  const [edit, setEdit] = useState<EditState | null>(null);
  const [editError, setEditError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Resource | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ResourceStatus>('all');

  if (!currentUser) return null;
  const resources = getUserResources(state, currentUser.id);
  const visibleResources = resources.filter((resource) => statusFilter === 'all' || resource.status === statusFilter);
  const statusFilters: { key: 'all' | ResourceStatus; label: string }[] = [
    { key: 'all', label: '全部' },
    { key: 'collecting', label: STATUS_LABEL.collecting },
    { key: 'open', label: STATUS_LABEL.open },
    { key: 'review', label: STATUS_LABEL.review },
    { key: 'paused', label: STATUS_LABEL.paused },
  ];
  const editingResource = edit ? resources.find((r) => r.id === edit.id) ?? null : null;

  const openEdit = (resource: Resource) => {
    setEditError('');
    setEdit({
      id: resource.id,
      quotes: resource.quotes.map((q) => ({
        label: q.label,
        amount: String(q.amount),
        unit: q.unit,
      })),
      description: resource.description,
    });
  };

  const closeEdit = () => {
    setEdit(null);
    setEditError('');
  };

  const saveEdit = (event: FormEvent) => {
    event.preventDefault();
    if (!edit || !editingResource) return;
    setEditError('');
    const amounts = edit.quotes.map((q) => Number(q.amount));
    if (amounts.some((a) => !Number.isFinite(a) || a <= 0)) {
      setEditError('所有报价都必须是大于 0 的数字。');
      return;
    }
    if (editingResource.kind === 'api') {
      const min = editingResource.minQuote ?? 0;
      const max = editingResource.maxQuote ?? Infinity;
      if (amounts.some((a) => a < min - 1e-9 || a > max + 1e-9)) {
        setEditError(
          `API 报价必须在允许区间 ${formatRate(min)} – ${formatRate(max)} 之内。`,
        );
        return;
      }
    }
    if (edit.description.trim().length < 6) {
      setEditError('请至少填写 6 个字的资源说明。');
      return;
    }
    const quotes = editingResource.quotes.map((quote, index) => ({
      ...quote,
      amount: amounts[index],
    }));
    const now = nowISO();
    const patch: Partial<Resource> = {
      quotes,
      sortPrice: Math.min(...quotes.map((q) => q.amount)),
      description: edit.description.trim(),
      updatedAt: now,
      updatedLabel: formatDate(now),
    };
    if (editingResource.referenceRate !== undefined) {
      patch.referenceRate = quotes[0]?.amount;
    }
    const result = updateResource(editingResource.id, patch);
    if (!result.ok) {
      setEditError(result.error ?? '保存失败，请稍后重试。');
      return;
    }
    toast.success('报价与说明已更新');
    closeEdit();
  };

  const toggleStatus = (resource: Resource) => {
    const next: ResourceStatus =
      resource.status === 'paused'
        ? resource.kind === 'station'
          ? 'collecting'
          : 'open'
        : 'paused';
    const result = updateResource(resource.id, { status: next });
    if (!result.ok) {
      toast.error(result.error ?? '状态更新失败');
      return;
    }
    toast.success(next === 'paused' ? '资源已暂停展示' : '资源已恢复展示');
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const result = removeResource(deleteTarget.id);
    if (!result.ok) {
      toast.error(result.error ?? '删除失败，请稍后重试。');
      return;
    }
    toast.success('资源已删除');
    setDeleteTarget(null);
  };

  return (
    <div className="account-section">
      <div className="account-section-head">
        <div>
          <p className="section-kicker">供给方门户</p>
          <h2>我的资源</h2>
          <p>管理已上架的号台与 API 额度，调整报价、编辑说明或暂停展示。</p>
        </div>
        <Link to="/supplier/list" className="btn btn-primary">
          <Plus size={17} aria-hidden="true" />
          上架新资源
        </Link>
      </div>

      {resources.length === 0 ? (
        <div className="empty-state empty-state--small">
          <span className="empty-icon" aria-hidden="true">
            <Plus size={28} />
          </span>
          <h2>还没有上架资源</h2>
          <p>选择号台或 API 额度渠道，填写报价与规则，提交凭证后即可开始匹配需求。</p>
        </div>
      ) : (
        <div className="account-table-card">
          <div className="account-table-toolbar">
            <div className="filter-chips" role="group" aria-label="按状态筛选资源">
              {statusFilters.map((item) => {
                const count =
                  item.key === 'all'
                    ? resources.length
                    : resources.filter((resource) => resource.status === item.key).length;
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
              显示 <strong>{visibleResources.length}</strong> / {resources.length} 个资源
            </span>
          </div>
          <div className="table-wrap">
            <table className="data-table account-compact-table">
              <thead>
                <tr>
                  <th scope="col">资源</th>
                  <th scope="col">类型 / 渠道</th>
                  <th scope="col">当前报价</th>
                  <th scope="col">状态</th>
                  <th scope="col">更新时间</th>
                  <th scope="col">操作</th>
                </tr>
              </thead>
              <tbody>
                {visibleResources.map((resource) => {
                  const isApi = resource.kind === 'api';
                  const quoteText = isApi
                    ? `${formatRate(resource.referenceRate ?? resource.quotes[0]?.amount ?? resource.sortPrice)} USDT / $1 用量`
                    : resource.quotes
                        .map((q) => `${q.label} ${formatPrice(resource.kind, q.amount)}${q.unit}`)
                        .join(' / ');
                  return (
                    <tr key={resource.id}>
                      <td>
                        <div className="account-table-identity">
                          <span className="owned-icon">
                            <PlatformIcon src={resource.icon} alt={resource.channel} size={24} />
                          </span>
                          <div>
                            <strong>{resource.name}</strong>
                            <span>{resource.subtitle}</span>
                            {resource.description && <span className="account-table-desc">{resource.description}</span>}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span>{isApi ? 'API 额度' : '跑付号台'}</span>
                        <span className="account-table-sub">{resource.channel}</span>
                      </td>
                      <td className="account-table-quote">{quoteText}</td>
                      <td>
                        <span className={cn('status-badge', `status-badge--${STATUS_TONE[resource.status]}`)}>
                          <span className="status-dot" aria-hidden="true" />
                          {STATUS_LABEL[resource.status]}
                        </span>
                      </td>
                      <td>
                        <span className="table-date">{resource.updatedLabel}</span>
                      </td>
                      <td>
                        <RowActionsMenu label={`${resource.name} 的操作`}>
                          {(close) => (
                            <>
                              <Link
                                to={`/resources/${resource.id}`}
                                role="menuitem"
                                className="row-actions-item"
                                onClick={close}
                              >
                                <ArrowUpRight size={14} aria-hidden="true" />
                                查看详情
                              </Link>
                              <button
                                type="button"
                                role="menuitem"
                                className="row-actions-item"
                                onClick={() => {
                                  close();
                                  openEdit(resource);
                                }}
                              >
                                <Pencil size={14} aria-hidden="true" />
                                编辑报价
                              </button>
                              {resource.status !== 'review' && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="row-actions-item"
                                  onClick={() => {
                                    close();
                                    toggleStatus(resource);
                                  }}
                                >
                                  {resource.status === 'paused' ? (
                                    <>
                                      <PlayCircle size={14} aria-hidden="true" />
                                      恢复展示
                                    </>
                                  ) : (
                                    <>
                                      <PauseCircle size={14} aria-hidden="true" />
                                      暂停展示
                                    </>
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                role="menuitem"
                                className="row-actions-item row-actions-item--danger"
                                onClick={() => {
                                  close();
                                  setDeleteTarget(resource);
                                }}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                                删除
                              </button>
                            </>
                          )}
                        </RowActionsMenu>
                      </td>
                    </tr>
                  );
                })}
                {visibleResources.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      <div className="table-empty">
                        <p>当前筛选条件下没有资源。</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={!!edit && !!editingResource}
        onClose={closeEdit}
        title="编辑报价与说明"
        eyebrow={editingResource ? `${editingResource.kind === 'api' ? 'API 额度' : '跑付号台'} · ${editingResource.name}` : undefined}
        size="md"
        footer={
          <div className="modal-form-actions">
            <button type="button" className="btn btn-ghost" onClick={closeEdit}>
              取消
            </button>
            <button type="submit" form="edit-resource-form" className="btn btn-primary">
              保存修改
            </button>
          </div>
        }
      >
        {editingResource && edit && (
          <form id="edit-resource-form" className="form-grid" onSubmit={saveEdit} noValidate>
            {editError && (
              <div className="form-alert form-alert--error" role="alert">
                {editError}
              </div>
            )}
            <div className="edit-quote-list">
              {edit.quotes.map((quote, index) => (
                <label className="field" key={`${quote.label}-${index}`}>
                  <span className="field-label">
                    {quote.label}
                    {editingResource.kind === 'api' && (
                      <span className="field-hint">USDT / $1 用量</span>
                    )}
                  </span>
                  <span className="input-with-unit">
                    <input
                      className="input"
                      inputMode="decimal"
                      value={quote.amount}
                      onChange={(event) => {
                        const next = [...edit.quotes];
                        next[index] = { ...quote, amount: event.target.value };
                        setEdit({ ...edit, quotes: next });
                      }}
                      aria-label={`${quote.label}报价`}
                    />
                    <span>{quote.unit}</span>
                  </span>
                  {editingResource.kind === 'api' && (
                    <span className="field-hint">
                      允许区间：{formatRate(editingResource.minQuote ?? 0)} –{' '}
                      {formatRate(editingResource.maxQuote ?? 0)}
                    </span>
                  )}
                </label>
              ))}
            </div>
            <label className="field">
              <span className="field-label">资源说明</span>
              <textarea
                className="textarea"
                rows={4}
                value={edit.description}
                onChange={(event) => setEdit({ ...edit, description: event.target.value })}
              />
            </label>
            <p className="form-info-note">
              更新后的报价会立即展示在号台市场。调价仅对之后提交的新资源生效，已提交资源保持原锁定费率。
            </p>
          </form>
        )}
      </Modal>

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="确认删除资源"
        eyebrow="不可撤销的操作"
        size="sm"
        footer={
          <div className="modal-form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteTarget(null)}>
              取消
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmDelete}>
              <Trash2 size={15} aria-hidden="true" />
              确认删除
            </button>
          </div>
        }
      >
        <p className="confirm-text">
          删除「<strong>{deleteTarget?.name}</strong>」后，该资源将从市场下架，相关合作记录也会一并移除。此操作不可撤销。
        </p>
      </Modal>
    </div>
  );
}
