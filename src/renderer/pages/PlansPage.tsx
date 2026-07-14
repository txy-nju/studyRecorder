import React, { useState, useEffect } from 'react';
import type { StudyPlan, PlanType, PlanStatus } from '../../shared/types';
import TagSelector from '../components/TagSelector';

const PlansPage: React.FC = () => {
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<StudyPlan | null>(null);
  const [filterTagId, setFilterTagId] = useState<number | null>(null);

  // Form state
  const [formType, setFormType] = useState<PlanType>('quantitative');
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formTargetHours, setFormTargetHours] = useState('');
  const [formTargetDate, setFormTargetDate] = useState('');
  const [formTagIds, setFormTagIds] = useState<number[]>([]);

  useEffect(() => { loadPlans(); }, []);

  const loadPlans = async () => {
    const data = await window.electronAPI?.plans.getAll();
    setPlans(data || []);
  };

  const openCreateModal = () => {
    setEditingPlan(null);
    setFormType('quantitative');
    setFormTitle('');
    setFormDesc('');
    setFormTargetHours('');
    setFormTargetDate(new Date().toISOString().slice(0, 10));
    setFormTagIds([]);
    setShowModal(true);
  };

  const openEditModal = (plan: StudyPlan) => {
    setEditingPlan(plan);
    setFormType(plan.type);
    setFormTitle(plan.title);
    setFormDesc(plan.description || '');
    setFormTargetHours(plan.target_hours?.toString() || '');
    setFormTargetDate(plan.target_date || '');
    setFormTagIds((plan.tags || []).map(t => t.id));
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formTitle.trim()) { alert('请输入目标标题'); return; }
    if (!formTargetDate) { alert('请选择目标日期'); return; }
    if (formType === 'quantitative' && !formTargetHours) { alert('请输入目标时长'); return; }

    if (editingPlan) {
      await window.electronAPI?.plans.update({
        id: editingPlan.id,
        title: formTitle,
        description: formDesc || null,
        target_hours: formType === 'quantitative' ? parseFloat(formTargetHours) : null,
        target_date: formTargetDate,
        tagIds: formTagIds,
      });
    } else {
      await window.electronAPI?.plans.create({
        type: formType,
        title: formTitle,
        description: formDesc,
        target_hours: formType === 'quantitative' ? parseFloat(formTargetHours) : undefined,
        target_date: formTargetDate,
        tagIds: formTagIds,
      });
    }
    setShowModal(false);
    loadPlans();
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这个计划吗？')) return;
    await window.electronAPI?.plans.delete(id);
    loadPlans();
  };

  const handleToggleStatus = async (id: number, currentStatus: PlanStatus) => {
    const nextStatus: PlanStatus = currentStatus === 'active' ? 'completed' : 'active';
    await window.electronAPI?.plans.toggleStatus(id, nextStatus);
    loadPlans();
  };

  const getStatusBadge = (status: PlanStatus) => {
    const labels: Record<PlanStatus, string> = { active: '进行中', completed: '已完成', cancelled: '已取消' };
    return <span className={`badge badge-${status}`}>{labels[status]}</span>;
  };

  const filteredPlans = filterTagId
    ? plans.filter(p => (p.tags || []).some(t => t.id === filterTagId))
    : plans;

  return (
    <div className="plans-page">
      <div className="page-header">
        <h2>📋 学习规划</h2>
        <button className="btn btn-primary" onClick={openCreateModal}>+ 新建计划</button>
      </div>

      {/* Plan list */}
      {filteredPlans.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <div className="empty-state-text">还没有学习计划，点击上方按钮创建</div>
        </div>
      ) : (
        <div className="plans-list">
          {filteredPlans.map(plan => (
            <div key={plan.id} className={`card plan-card ${plan.status}`}>
              <div className="plan-card-header">
                <div style={{ flex: 1 }}>
                  <h3 style={{ marginBottom: 4 }}>
                    {plan.title}
                    {getStatusBadge(plan.status)}
                    <span className="badge" style={{
                      background: plan.type === 'quantitative' ? '#eff6ff' : '#fef3c7',
                      color: plan.type === 'quantitative' ? '#3b82f6' : '#f59e0b',
                      marginLeft: 6,
                    }}>
                      {plan.type === 'quantitative' ? '定量' : '定性'}
                    </span>
                  </h3>
                  {plan.description && (
                    <div className="text-secondary">{plan.description}</div>
                  )}
                </div>
                <div className="flex gap-2">
                  {plan.status === 'active' && (
                    <button className="btn btn-sm" onClick={() => handleToggleStatus(plan.id, plan.status)}>
                      ✅ 标记完成
                    </button>
                  )}
                  {plan.status === 'completed' && (
                    <button className="btn btn-sm" onClick={() => handleToggleStatus(plan.id, plan.status)}>
                      🔄 重新打开
                    </button>
                  )}
                  <button className="btn btn-sm" onClick={() => openEditModal(plan)}>编辑</button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(plan.id)}>删除</button>
                </div>
              </div>

              <div className="plan-card-details flex gap-4 mt-4">
                <div><span className="text-secondary">目标日期：</span>{plan.target_date}</div>
                {plan.type === 'quantitative' && plan.target_hours && (
                  <>
                    <div><span className="text-secondary">目标时长：</span>{plan.target_hours} 小时</div>
                    <div style={{ flex: 1 }}>
                      <span className="text-secondary">完成率：</span>
                      {(plan as any).completionRate || 0}%
                      <div className="progress-bar mt-2">
                        <div
                          className="progress-bar-fill"
                          style={{
                            width: `${Math.min(100, (plan as any).completionRate || 0)}%`,
                            backgroundColor: 'var(--color-primary)',
                          }}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="flex gap-2 mt-2">
                {plan.tags?.map(tag => (
                  <span key={tag.id} className="tag-chip" style={{ backgroundColor: tag.color }}>
                    {tag.name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>{editingPlan ? '编辑计划' : '新建计划'}</h3>
              <button className="btn btn-sm" onClick={() => setShowModal(false)}>✕</button>
            </div>

            <div className="form-group">
              <label className="form-label">目标类型</label>
              <select
                className="form-select"
                value={formType}
                onChange={(e) => setFormType(e.target.value as PlanType)}
              >
                <option value="quantitative">定量目标（设定时长，自动计算完成率）</option>
                <option value="qualitative">定性目标（自然语言描述，手动标记完成）</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">标题 *</label>
              <input
                type="text"
                className="form-input"
                placeholder={formType === 'quantitative' ? '例如：本周学习数学10小时' : '例如：理解线性代数第三章'}
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">描述（可选）</label>
              <textarea
                className="form-input form-textarea"
                placeholder="补充说明..."
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
              />
            </div>

            {formType === 'quantitative' && (
              <div className="form-group">
                <label className="form-label">目标时长（小时）*</label>
                <input
                  type="number"
                  className="form-input"
                  placeholder="10"
                  min="0.5"
                  step="0.5"
                  value={formTargetHours}
                  onChange={(e) => setFormTargetHours(e.target.value)}
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">目标日期 *</label>
              <input
                type="date"
                className="form-input"
                value={formTargetDate}
                onChange={(e) => setFormTargetDate(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">关联标签</label>
              <TagSelector
                selectedTagIds={formTagIds}
                onChange={setFormTagIds}
              />
            </div>

            <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => setShowModal(false)}>取消</button>
              <button className="btn btn-primary" onClick={handleSave}>
                {editingPlan ? '保存' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlansPage;
