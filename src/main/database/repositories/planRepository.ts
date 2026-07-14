import Database from 'better-sqlite3';
import { getDb } from '../connection';
import { StudyPlan, CreatePlanInput, PlanStatus } from '../../../shared/types';
import { TagRepository } from './tagRepository';

export class PlanRepository {
  private db: Database.Database;
  private tagRepo: TagRepository;

  constructor() {
    this.db = getDb();
    this.tagRepo = new TagRepository();
  }

  getById(id: number): StudyPlan | undefined {
    const plan = this.db.prepare('SELECT * FROM study_plans WHERE id = ?').get(id) as StudyPlan | undefined;
    if (plan) {
      plan.tags = this.tagRepo.getTagsForPlan(id);
    }
    return plan;
  }

  getAll(): StudyPlan[] {
    const plans = this.db.prepare('SELECT * FROM study_plans ORDER BY target_date ASC, created_at DESC').all() as StudyPlan[];
    plans.forEach(p => {
      p.tags = this.tagRepo.getTagsForPlan(p.id);
    });
    return plans;
  }

  getByDate(date: string): StudyPlan[] {
    const plans = this.db.prepare(
      'SELECT * FROM study_plans WHERE target_date = ? ORDER BY created_at ASC'
    ).all(date) as StudyPlan[];

    plans.forEach(p => {
      p.tags = this.tagRepo.getTagsForPlan(p.id);
    });
    return plans;
  }

  getByDateRange(startDate: string, endDate: string): StudyPlan[] {
    const plans = this.db.prepare(
      'SELECT * FROM study_plans WHERE target_date >= ? AND target_date <= ? ORDER BY target_date ASC'
    ).all(startDate, endDate) as StudyPlan[];

    plans.forEach(p => {
      p.tags = this.tagRepo.getTagsForPlan(p.id);
    });
    return plans;
  }

  create(input: CreatePlanInput): StudyPlan {
    const result = this.db.prepare(`
      INSERT INTO study_plans (type, title, description, target_hours, target_date, status)
      VALUES (?, ?, ?, ?, ?, 'active')
    `).run(input.type, input.title, input.description || null, input.target_hours || null, input.target_date);

    const planId = result.lastInsertRowid as number;
    this.setTags(planId, input.tagIds);
    return this.getById(planId)!;
  }

  update(id: number, data: {
    title?: string;
    description?: string | null;
    target_hours?: number | null;
    target_date?: string;
    tagIds?: number[];
  }): StudyPlan | undefined {
    const plan = this.getById(id);
    if (!plan) return undefined;

    const title = data.title ?? plan.title;
    const description = data.description !== undefined ? data.description : plan.description;
    const target_hours = data.target_hours !== undefined ? data.target_hours : plan.target_hours;
    const target_date = data.target_date ?? plan.target_date;

    this.db.prepare(`
      UPDATE study_plans
      SET title = ?, description = ?, target_hours = ?, target_date = ?
      WHERE id = ?
    `).run(title, description, target_hours, target_date, id);

    if (data.tagIds !== undefined) {
      this.setTags(id, data.tagIds);
    }

    return this.getById(id);
  }

  updateStatus(id: number, status: PlanStatus): StudyPlan | undefined {
    const completedAt = status === 'completed'
      ? (() => {
          const d = new Date();
          const pad = (n: number) => String(n).padStart(2, '0');
          return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        })()
      : null;

    this.db.prepare(
      'UPDATE study_plans SET status = ?, completed_at = ? WHERE id = ?'
    ).run(status, completedAt, id);

    return this.getById(id);
  }

  delete(id: number): boolean {
    const result = this.db.prepare('DELETE FROM study_plans WHERE id = ?').run(id);
    return result.changes > 0;
  }

  getCompletionRate(planId: number): number {
    const plan = this.getById(planId);
    if (!plan || plan.type !== 'quantitative' || !plan.target_hours || plan.target_hours === 0) return 0;

    // Get all tag ids associated with this plan
    const planTags = plan.tags || [];
    if (planTags.length === 0) return 0;

    const tagIds = new Set<number>();
    for (const tag of planTags) {
      const descendantIds = this.tagRepo.getDescendantIds(tag.id);
      descendantIds.forEach(id => tagIds.add(id));
    }

    const placeholders = Array.from(tagIds).map(() => '?').join(',');
    if (!placeholders) return 0;

    const result = this.db.prepare(`
      SELECT COALESCE(SUM(ss.duration_ms), 0) as total_ms
      FROM study_sessions ss
      JOIN session_tags st ON ss.id = st.session_id
      WHERE st.tag_id IN (${placeholders})
      AND ss.status IN ('completed', 'timeout')
    `).get(...Array.from(tagIds)) as { total_ms: number };

    const actualHours = result.total_ms / (1000 * 60 * 60);
    return Math.min(100, Math.round((actualHours / plan.target_hours) * 100));
  }

  private setTags(planId: number, tagIds: number[]): void {
    this.db.prepare('DELETE FROM plan_tags WHERE plan_id = ?').run(planId);
    const stmt = this.db.prepare('INSERT INTO plan_tags (plan_id, tag_id) VALUES (?, ?)');
    const transaction = this.db.transaction(() => {
      tagIds.forEach(tagId => stmt.run(planId, tagId));
    });
    transaction();
  }
}
