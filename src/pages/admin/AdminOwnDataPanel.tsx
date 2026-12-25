import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Database,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_LABEL,
  CHANNEL_FILTERS,
  RATE_CATEGORY_FILTERS,
  isAdminPlatformResource,
  type Resource,
  type ResourceCategory,
  type ResourceKind,
  type ResourceStatus,
} from '../../data/resources';
import { cn, formatMoney, formatRate } from '../../lib/format';
import { useApp, type AdminPlatformResourceInput } from '../../lib/store';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';

type KindFilter = 'all' | ResourceKind;
type FormState = {
  kind: ResourceKind;
  name: string;
  channel: string;
  channelKey: string;
  category: ResourceCategory;
  provider: string;
  price: string;
  price2: string;
  price2Label: string;
  minQuote: string;
  maxQuote: string;
  settle: string;
  description: string;
  status: ResourceStatus;
  models: string;
  packages: string;
  platformUrl: string;
  officialUrl: string;
};

const STATION_CHANNELS = CHANNEL_FILTERS.filter((c) => c !== '全部');
const API_CATEGORIES = RATE_CATEGORY_FILTERS.filter((c) => c.key !== 'all').map(
  (c) => c.key as ResourceCategory,
);

const emptyForm = (kind: ResourceKind = 'station'): FormState => ({
  kind,
  name: '',
  channel: kind === 'station' ? 'Claude' : 'OpenAI',
  channelKey: '',
  category: 'api',
  provider: '',
  price: '',
  price2: '',
  price2Label: '不保量',
  minQuote: '',
  maxQuote: '',
  settle: kind === 'api' ? 'T+1 对账 · USDT TRC20' : '随时结算',
  description: '',
  status: kind === 'api' ? 'open' : 'collecting',
  models: '全模型',
  packages: kind === 'api' ? '' : '全部套餐',
  platformUrl: '',
  officialUrl: '',
});

const fromResource = (resource: Resource): FormState => ({
  kind: resource.kind,
  name: resource.name,
  channel: resource.channel,
  channelKey: resource.channelKey || '',
  category: resource.category === 'station' ? 'api' : resource.category,
  provider: resource.provider || '',
  price: String(resource.quotes[0]?.amount ?? resource.referenceRate ?? ''),
  price2: resource.quotes[1] ? String(resource.quotes[1].amount) : '',
  price2Label: resource.quotes[1]?.label || '不保量',
  minQuote: resource.minQuote != null ? String(resource.minQuote) : '',
  maxQuote: resource.maxQuote != null ? String(resource.maxQuote) : '',
  settle: resource.settle,
  description: resource.description,
  status: resource.status,
  models: resource.models.join(', '),
  packages: resource.packages.join(', '),
  platformUrl: resource.platformUrl || '',
  officialUrl: resource.officialUrl || '',
});

const splitList = (input: string) =>
  input
    .split(/[,，/、\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

const statusLabel = (status: string) => {
  if (status === 'collecting') return '收量中';
  if (status === 'open') return '开放报价';
  if (status === 'review') return '审核中';
  if (status === 'paused') return '已暂停';
  return status;
};

export function AdminOwnDataPanel() {
  const {
    state,
    adminUpsertPlatformResource,
    adminDeletePlatformResource,
    adminSyncExternalCatalog,
  } = useApp();
  const toast = useToast();
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [query, setQuery] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Resource | null>(null);

  const ownResources = useMemo(
    () => state.resources.filter(isAdminPlatformResource),
    [state.resources],
  );
  const syncedCount = useMemo(
    () => state.resources.filter((r) => r.source === 'paofu' || r.source === 'apikey').length,
    [state.resources],
  );
  const supplierCount = useMemo(
    () =>
      state.resources.filter(
        (r) => r.source === 'platform' && r.ownerId && r.ownerId !== 'platform',
      ).length,
    [state.resources],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...ownResources]
      .filter((r) => (kindFilter === 'all' ? true : r.kind === kindFilter))
      .filter((r) => {
        if (!q) return true;
        return [r.name, r.channel, r.channelKey ?? '', r.provider, r.description]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));
  }, [ownResources, kindFilter, query]);

  const openCreate = (kind: ResourceKind) => {
    setEditingId(null);
    setForm(emptyForm(kind));
    setFormError('');
    setEditorOpen(true);
  };

  const openEdit = (resource: Resource) => {
    setEditingId(resource.id);
    setForm(fromResource(resource));
    setFormError('');
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditingId(null);
    setFormError('');
  };

  const buildInput = (): AdminPlatformResourceInput & { id?: string } => {
    const price = Number(form.price);
    const quotes =
      form.kind === 'api'
        ? [{ label: '平台参考费率', amount: price, unit: 'USDT / $1 用量' }]
        : [
            {
              label: form.price2 ? '保量' : '公开报价',
              amount: price,
              unit: '/ 刀',
            },
            ...(form.price2
              ? [
                  {
                    label: form.price2Label.trim() || '不保量',
                    amount: Number(form.price2),
                    unit: '/ 刀',
                  },
                ]
              : []),
          ];
    return {
      id: editingId || undefined,
      kind: form.kind,
      name: form.name,
      channel: form.channel,
      channelKey: form.kind === 'api' ? form.channelKey || undefined : undefined,
      category: form.kind === 'api' ? form.category : 'station',
      provider: form.provider || undefined,
      quotes,
      settle: form.settle,
      description: form.description,
      status: form.status,
      models: splitList(form.models),
      packages: splitList(form.packages || form.name),
      minQuote: form.kind === 'api' && form.minQuote ? Number(form.minQuote) : undefined,
      maxQuote: form.kind === 'api' && form.maxQuote ? Number(form.maxQuote) : undefined,
      referenceRate: form.kind === 'api' ? price : undefined,
      platformUrl: form.kind === 'station' ? form.platformUrl : undefined,
      officialUrl: form.kind === 'api' ? form.officialUrl : undefined,
    };
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    const result = adminUpsertPlatformResource(buildInput());
    if (!result.ok) {
      setFormError(result.error || '保存失败');
      return;
    }
    toast.success(editingId ? '平台自有数据已更新' : '平台自有数据已新增');
    closeEditor();
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const result = adminDeletePlatformResource(deleteTarget.id);
    if (!result.ok) toast.error(result.error || '删除失败');
    else toast.success('已删除平台自有数据');
    setDeleteTarget(null);
  };

  const syncExternal = () => {
    const result = adminSyncExternalCatalog();
    if (!result.ok) toast.error(result.error || '同步失败');
    else toast.success('已刷新 paofu / apikey 同步目录，平台自有数据未改动');
  };

  return (
    <>
      <div className="admin-panel-stack">
        <section className="panel-card admin-panel">
          <div className="admin-toolbar admin-users-toolbar">
            <div>
              <span className="panel-step-label">PLATFORM OWNED</span>
              <h2>平台自有数据</h2>
              <p>
                管理员可增删改查平台自有号台与 API 费率。paofu / apikey 同步数据与供给方上架数据不在此列表，同步刷新也不会覆盖这里。
              </p>
            </div>
            <div className="admin-toolbar-actions">
              <label className="search-field search-field--compact admin-search">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">搜索平台自有数据</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索名称、渠道、说明"
                />
              </label>
              <button type="button" className="btn btn-ghost btn-small" onClick={syncExternal}>
                <RefreshCw size={15} aria-hidden="true" />
                刷新同步目录
              </button>
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => openCreate('station')}
              >
                <Plus size={15} aria-hidden="true" />
                新增号台
              </button>
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => openCreate('api')}
              >
                <Plus size={15} aria-hidden="true" />
                新增 API 费率
              </button>
            </div>
          </div>

          <div className="admin-user-filters">
            <div className="filter-chips">
              {(
                [
                  { key: 'all', label: `全部 ${ownResources.length}` },
                  {
                    key: 'station',
                    label: `号台 ${ownResources.filter((r) => r.kind === 'station').length}`,
                  },
                  {
                    key: 'api',
                    label: `API 费率 ${ownResources.filter((r) => r.kind === 'api').length}`,
                  },
                ] as { key: KindFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={cn('chip-button', kindFilter === item.key && 'is-active')}
                  onClick={() => setKindFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="admin-user-count">
              同步数据 <strong>{syncedCount}</strong> · 供给方上架 <strong>{supplierCount}</strong> ·
              平台自有 <strong>{ownResources.length}</strong>
            </span>
          </div>

          <div className="table-wrap">
            <table className="data-table admin-table admin-table--wide">
              <thead>
                <tr>
                  <th scope="col">类型</th>
                  <th scope="col">名称 / 渠道</th>
                  <th scope="col">报价 / 费率</th>
                  <th scope="col">状态</th>
                  <th scope="col">更新时间</th>
                  <th scope="col">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((resource) => (
                  <tr key={resource.id}>
                    <td>
                      <span className="role-chip role-chip--teal">
                        {resource.kind === 'api' ? 'API 费率' : '号台'}
                      </span>
                    </td>
                    <td>
                      <div className="admin-user-cell">
                        <strong>{resource.name}</strong>
                        <span>
                          {resource.channel}
                          {resource.channelKey ? ` · ${resource.channelKey}` : ''}
                          {resource.kind === 'api' ? ` · ${CATEGORY_LABEL[resource.category]}` : ''}
                        </span>
                      </div>
                    </td>
                    <td>
                      {resource.kind === 'api'
                        ? `${formatRate(resource.referenceRate ?? resource.sortPrice)} USDT / $1`
                        : resource.quotes
                            .map((q) => `${formatMoney(q.amount)} ${q.unit}`)
                            .join(' · ')}
                    </td>
                    <td>{statusLabel(resource.status)}</td>
                    <td>{resource.updatedLabel}</td>
                    <td>
                      <div className="table-actions admin-user-actions">
                        <Link className="btn btn-ghost btn-xs" to={`/resources/${resource.id}`}>
                          查看
                        </Link>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() => openEdit(resource)}
                        >
                          <Pencil size={13} aria-hidden="true" />
                          编辑
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs admin-delete-btn"
                          onClick={() => setDeleteTarget(resource)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      <div className="table-empty">
                        <Database size={22} aria-hidden="true" />
                        <p>还没有平台自有数据。可新增号台或 API 费率；不会写入演示假数据。</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <Modal
        open={editorOpen}
        onClose={closeEditor}
        title={editingId ? '编辑平台自有数据' : '新增平台自有数据'}
        eyebrow={form.kind === 'api' ? '平台自有 · API 费率' : '平台自有 · 号台'}
        size="lg"
        footer={
          <div className="modal-form-actions">
            <button type="button" className="btn btn-ghost" onClick={closeEditor}>
              取消
            </button>
            <button type="submit" form="admin-own-data-form" className="btn btn-primary">
              {editingId ? '保存修改' : '创建'}
            </button>
          </div>
        }
      >
        <form id="admin-own-data-form" className="form-grid" onSubmit={submit} noValidate>
          {formError && (
            <div className="form-alert form-alert--error" role="alert">
              {formError}
            </div>
          )}

          {!editingId && (
            <div className="field">
              <span className="field-label">类型</span>
              <div className="segmented-control">
                <button
                  type="button"
                  className={form.kind === 'station' ? 'is-active' : ''}
                  onClick={() => setForm({ ...emptyForm('station'), name: form.name })}
                >
                  号台
                </button>
                <button
                  type="button"
                  className={form.kind === 'api' ? 'is-active' : ''}
                  onClick={() => setForm({ ...emptyForm('api'), name: form.name })}
                >
                  API 费率
                </button>
              </div>
            </div>
          )}

          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">
                名称 <em>*</em>
              </span>
              <input
                className="input"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder={form.kind === 'api' ? '例如 Claude 官方通道' : '例如 Claude-自有号台'}
              />
            </label>
            <label className="field">
              <span className="field-label">
                渠道 <em>*</em>
              </span>
              <select
                className="input"
                value={form.channel}
                onChange={(event) => setForm({ ...form, channel: event.target.value })}
              >
                {STATION_CHANNELS.map((channel) => (
                  <option key={channel} value={channel}>
                    {channel}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {form.kind === 'api' && (
            <div className="form-row form-row--two">
              <label className="field">
                <span className="field-label">
                  channelKey
                  <span className="field-hint">唯一标识，可留空自动生成</span>
                </span>
                <input
                  className="input input--mono"
                  value={form.channelKey}
                  onChange={(event) => setForm({ ...form, channelKey: event.target.value })}
                  placeholder="claude-platform"
                />
              </label>
              <label className="field">
                <span className="field-label">分类</span>
                <select
                  className="input"
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value as ResourceCategory })
                  }
                >
                  {API_CATEGORIES.map((key) => (
                    <option key={key} value={key}>
                      {CATEGORY_LABEL[key]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">
                {form.kind === 'api' ? '参考费率' : '报价'} <em>*</em>
                <span className="field-hint">
                  {form.kind === 'api' ? 'USDT / $1 用量' : 'USDT / 刀'}
                </span>
              </span>
              <input
                className="input"
                inputMode="decimal"
                value={form.price}
                onChange={(event) => setForm({ ...form, price: event.target.value })}
                placeholder={form.kind === 'api' ? '0.55' : '2.4'}
              />
            </label>
            {form.kind === 'station' ? (
              <label className="field">
                <span className="field-label">
                  第二档报价
                  <span className="field-hint">选填</span>
                </span>
                <div className="form-row form-row--two" style={{ gap: 8 }}>
                  <input
                    className="input"
                    value={form.price2Label}
                    onChange={(event) => setForm({ ...form, price2Label: event.target.value })}
                    placeholder="档位名"
                  />
                  <input
                    className="input"
                    inputMode="decimal"
                    value={form.price2}
                    onChange={(event) => setForm({ ...form, price2: event.target.value })}
                    placeholder="金额"
                  />
                </div>
              </label>
            ) : (
              <label className="field">
                <span className="field-label">供应方显示名</span>
                <input
                  className="input"
                  value={form.provider}
                  onChange={(event) => setForm({ ...form, provider: event.target.value })}
                  placeholder="默认与名称相同"
                />
              </label>
            )}
          </div>

          {form.kind === 'api' && (
            <div className="form-row form-row--two">
              <label className="field">
                <span className="field-label">最低可报</span>
                <input
                  className="input"
                  inputMode="decimal"
                  value={form.minQuote}
                  onChange={(event) => setForm({ ...form, minQuote: event.target.value })}
                />
              </label>
              <label className="field">
                <span className="field-label">最高可报</span>
                <input
                  className="input"
                  inputMode="decimal"
                  value={form.maxQuote}
                  onChange={(event) => setForm({ ...form, maxQuote: event.target.value })}
                />
              </label>
            </div>
          )}

          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">结算规则</span>
              <input
                className="input"
                value={form.settle}
                onChange={(event) => setForm({ ...form, settle: event.target.value })}
              />
            </label>
            <div className="field">
              <span className="field-label">前台状态</span>
              <div className="segmented-control">
                {(form.kind === 'api'
                  ? (['open', 'paused', 'review'] as ResourceStatus[])
                  : (['collecting', 'open', 'paused', 'review'] as ResourceStatus[])
                ).map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={form.status === status ? 'is-active' : ''}
                    onClick={() => setForm({ ...form, status })}
                  >
                    {statusLabel(status)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="form-row form-row--two">
            <label className="field">
              <span className="field-label">模型</span>
              <input
                className="input"
                value={form.models}
                onChange={(event) => setForm({ ...form, models: event.target.value })}
                placeholder="逗号分隔"
              />
            </label>
            <label className="field">
              <span className="field-label">套餐 / 覆盖</span>
              <input
                className="input"
                value={form.packages}
                onChange={(event) => setForm({ ...form, packages: event.target.value })}
                placeholder="逗号分隔"
              />
            </label>
          </div>

          <label className="field">
            <span className="field-label">
              {form.kind === 'api' ? '官方链接' : '号台链接'}
            </span>
            <input
              className="input"
              value={form.kind === 'api' ? form.officialUrl : form.platformUrl}
              onChange={(event) =>
                setForm(
                  form.kind === 'api'
                    ? { ...form, officialUrl: event.target.value }
                    : { ...form, platformUrl: event.target.value },
                )
              }
              placeholder="https://"
            />
          </label>

          <label className="field">
            <span className="field-label">
              说明 <em>*</em>
            </span>
            <textarea
              className="input"
              rows={4}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="前台详情页展示的说明，请填写真实业务信息"
            />
          </label>
          <p className="field-hint">
            状态为「收量中 / 开放报价」时会在号台市场与 API 费率前台展示；「审核中 / 已暂停」不公开展示。
          </p>
        </form>
      </Modal>

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="删除平台自有数据"
        eyebrow="不可恢复"
        size="sm"
        footer={
          <div className="modal-form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteTarget(null)}>
              取消
            </button>
            <button type="button" className="btn btn-primary" onClick={confirmDelete}>
              确认删除
            </button>
          </div>
        }
      >
        <p>
          确认删除「{deleteTarget?.name}」？同步数据与供给方上架不受影响，此条平台自有记录将从前台与后台移除。
        </p>
      </Modal>
    </>
  );
}
