import { useMemo, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useApp } from '../../lib/store';
import { useToast } from '../../components/Toast';
import { cn } from '../../lib/format';

export function AdminRatingTagsPanel() {
  const { state, upsertRatingTag, deleteRatingTag, setResourceRatingTags } = useApp();
  const toast = useToast();
  const [label, setLabel] = useState('');
  const [meaning, setMeaning] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [assignResourceId, setAssignResourceId] = useState('');
  const [assignTagIds, setAssignTagIds] = useState<string[]>([]);

  const liveResources = useMemo(
    () =>
      state.resources
        .filter((r) => r.status !== 'review')
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name, 'zh')),
    [state.resources],
  );

  const startEdit = (id: string) => {
    const tag = state.ratingTags.find((item) => item.id === id);
    if (!tag) return;
    setEditingId(tag.id);
    setLabel(tag.label);
    setMeaning(tag.meaning);
  };

  const resetForm = () => {
    setEditingId(null);
    setLabel('');
    setMeaning('');
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = upsertRatingTag({
      id: editingId ?? undefined,
      label,
      meaning,
    });
    if (!result.ok) {
      toast.error(result.error ?? '保存失败');
      return;
    }
    toast.success(editingId ? '评级标签已更新' : '评级标签已新增');
    resetForm();
  };

  const onDelete = (id: string) => {
    const result = deleteRatingTag(id);
    if (!result.ok) {
      toast.error(result.error ?? '删除失败');
      return;
    }
    toast.success('评级标签已删除');
    if (editingId === id) resetForm();
    setAssignTagIds((prev) => prev.filter((item) => item !== id));
  };

  const loadResourceTags = (resourceId: string) => {
    setAssignResourceId(resourceId);
    const resource = state.resources.find((r) => r.id === resourceId);
    setAssignTagIds(resource?.ratingTagIds ?? []);
  };

  const onAssign = (event: FormEvent) => {
    event.preventDefault();
    if (!assignResourceId) {
      toast.error('请先选择资源');
      return;
    }
    const result = setResourceRatingTags(assignResourceId, assignTagIds);
    if (!result.ok) {
      toast.error(result.error ?? '分配失败');
      return;
    }
    toast.success('资源评级标签已更新');
  };

  const toggleAssign = (tagId: string) => {
    setAssignTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
    );
  };

  return (
    <div className="admin-rating-layout">
      <section className="panel-card">
        <div className="panel-card-head">
          <p className="panel-eyebrow">标签化评级</p>
          <h2>维护评级标签</h2>
          <p>只定义标签名称与含义，不自动打分。分配给资源后，会在资源详情展示。</p>
        </div>
        <form className="form-grid" onSubmit={onSubmit}>
          <label className="field">
            <span className="field-label">标签名称</span>
            <input
              className="input"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="例如：报价透明"
              required
            />
          </label>
          <label className="field">
            <span className="field-label">含义说明</span>
            <textarea
              className="input"
              rows={3}
              value={meaning}
              onChange={(event) => setMeaning(event.target.value)}
              placeholder="写明这个标签代表什么，方便供需双方理解"
              required
            />
          </label>
          <div className="settings-actions">
            <button type="submit" className="btn btn-primary">
              {editingId ? (
                <>
                  <Check size={16} aria-hidden="true" />
                  保存修改
                </>
              ) : (
                <>
                  <Plus size={16} aria-hidden="true" />
                  新增标签
                </>
              )}
            </button>
            {editingId && (
              <button type="button" className="btn btn-ghost" onClick={resetForm}>
                取消编辑
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="panel-card">
        <div className="panel-card-head">
          <h2>已有标签</h2>
          <p>共 {state.ratingTags.length} 个</p>
        </div>
        {state.ratingTags.length === 0 ? (
          <p className="detail-empty-note">还没有评级标签。先新增标签，再分配给资源。</p>
        ) : (
          <div className="admin-rating-list">
            {state.ratingTags.map((tag) => (
              <article key={tag.id} className="admin-rating-item">
                <div>
                  <strong>{tag.label}</strong>
                  <p>{tag.meaning}</p>
                </div>
                <div className="admin-rating-actions">
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => startEdit(tag.id)}>
                    <Pencil size={14} aria-hidden="true" />
                    编辑
                  </button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => onDelete(tag.id)}>
                    <Trash2 size={14} aria-hidden="true" />
                    删除
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel-card">
        <div className="panel-card-head">
          <p className="panel-eyebrow">分配到资源</p>
          <h2>给资源打标签</h2>
          <p>选择资源后勾选标签。不会自动评分。</p>
        </div>
        <form className="form-grid" onSubmit={onAssign}>
          <label className="field">
            <span className="field-label">资源</span>
            <select
              className="input"
              value={assignResourceId}
              onChange={(event) => loadResourceTags(event.target.value)}
            >
              <option value="">选择资源</option>
              {liveResources.map((resource) => (
                <option value={resource.id} key={resource.id}>
                  {resource.name} · {resource.channel}
                </option>
              ))}
            </select>
          </label>
          <div className="field">
            <span className="field-label">评级标签</span>
            {state.ratingTags.length === 0 ? (
              <p className="field-hint">请先创建评级标签。</p>
            ) : (
              <div className="filter-chips" role="group" aria-label="选择评级标签">
                {state.ratingTags.map((tag) => (
                  <button
                    type="button"
                    key={tag.id}
                    className={cn('chip-button', assignTagIds.includes(tag.id) && 'is-active')}
                    onClick={() => toggleAssign(tag.id)}
                    disabled={!assignResourceId}
                  >
                    <Tags size={14} aria-hidden="true" />
                    {tag.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="submit" className="btn btn-primary" disabled={!assignResourceId}>
            保存资源标签
          </button>
        </form>
      </section>
    </div>
  );
}
