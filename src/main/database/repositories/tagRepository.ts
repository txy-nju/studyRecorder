import Database from 'better-sqlite3';
import { getDb } from '../connection';
import { Tag, TagTreeNode } from '../../../shared/types';

export class TagRepository {
  private db: Database.Database;

  constructor() {
    this.db = getDb();
  }

  getAll(): Tag[] {
    return this.db.prepare('SELECT * FROM tags ORDER BY sort_order ASC, name ASC').all() as Tag[];
  }

  getTree(): TagTreeNode[] {
    const allTags = this.getAll() as TagTreeNode[];
    const map = new Map<number, TagTreeNode>();
    const roots: TagTreeNode[] = [];

    allTags.forEach(tag => {
      tag.children = [];
      map.set(tag.id, tag);
    });

    allTags.forEach(tag => {
      if (tag.parent_id && map.has(tag.parent_id)) {
        map.get(tag.parent_id)!.children.push(tag);
      } else {
        roots.push(tag);
      }
    });

    return roots;
  }

  getById(id: number): Tag | undefined {
    return this.db.prepare('SELECT * FROM tags WHERE id = ?').get(id) as Tag | undefined;
  }

  getChildren(parentId: number): Tag[] {
    return this.db.prepare('SELECT * FROM tags WHERE parent_id = ? ORDER BY sort_order').all(parentId) as Tag[];
  }

  getDescendantIds(parentId: number): number[] {
    const ids: number[] = [parentId];
    const children = this.getChildren(parentId);
    for (const child of children) {
      ids.push(...this.getDescendantIds(child.id));
    }
    return ids;
  }

  // Find a tag by exact name + parent_id match (handles NULL parent correctly)
  findByNameAndParent(name: string, parentId: number | null): Tag | undefined {
    if (parentId === null) {
      return this.db.prepare(
        'SELECT * FROM tags WHERE name = ? AND parent_id IS NULL'
      ).get(name) as Tag | undefined;
    }
    return this.db.prepare(
      'SELECT * FROM tags WHERE name = ? AND parent_id = ?'
    ).get(name, parentId) as Tag | undefined;
  }

  // Create tags from a path of segments. Returns the leaf tag.
  // Uses a transaction so partial creation is rolled back on failure.
  findOrCreateByPath(segments: string[], color: string): Tag {
    const createTag = (name: string, color: string, parentId: number | null) => {
      const maxOrder = this.db.prepare(
        'SELECT COALESCE(MAX(sort_order), -1) + 1 as next_order FROM tags WHERE parent_id IS ?'
      ).get(parentId) as { next_order: number };
      const result = this.db.prepare(
        'INSERT INTO tags (name, color, parent_id, sort_order) VALUES (?, ?, ?, ?)'
      ).run(name, color, parentId, maxOrder.next_order);
      return this.getById(result.lastInsertRowid as number)!;
    };

    const transaction = this.db.transaction(() => {
      let parentId: number | null = null;

      for (const segment of segments) {
        const trimmed = segment.trim();
        if (!trimmed) continue; // skip empty segments from trailing/leading slashes

        let tag = this.findByNameAndParent(trimmed, parentId);
        if (!tag) {
          tag = createTag(trimmed, color, parentId);
        }
        parentId = tag.id;
      }

      // parentId now holds the id of the last segment (the leaf)
      return this.getById(parentId!)!;
    });

    return transaction();
  }

  create(name: string, color: string, parentId: number | null = null): Tag {
    const maxOrder = this.db.prepare(
      'SELECT COALESCE(MAX(sort_order), -1) + 1 as next_order FROM tags WHERE parent_id IS ?'
    ).get(parentId) as { next_order: number };

    const result = this.db.prepare(
      'INSERT INTO tags (name, color, parent_id, sort_order) VALUES (?, ?, ?, ?)'
    ).run(name, color, parentId, maxOrder.next_order);

    return this.getById(result.lastInsertRowid as number)!;
  }

  update(id: number, data: { name?: string; color?: string; parent_id?: number | null }): Tag | undefined {
    const tag = this.getById(id);
    if (!tag) return undefined;

    const name = data.name ?? tag.name;
    const color = data.color ?? tag.color;
    const parent_id = data.parent_id !== undefined ? data.parent_id : tag.parent_id;

    this.db.prepare(
      'UPDATE tags SET name = ?, color = ?, parent_id = ? WHERE id = ?'
    ).run(name, color, parent_id, id);

    return this.getById(id);
  }

  delete(id: number): boolean {
    const tag = this.getById(id);
    if (!tag) return false;

    // Set children's parent_id to null before deleting
    this.db.prepare('UPDATE tags SET parent_id = NULL WHERE parent_id = ?').run(id);
    this.db.prepare('DELETE FROM tags WHERE id = ?').run(id);
    return true;
  }

  reorder(orderedIds: number[]): void {
    const stmt = this.db.prepare('UPDATE tags SET sort_order = ? WHERE id = ?');
    const transaction = this.db.transaction(() => {
      orderedIds.forEach((id, index) => {
        stmt.run(index, id);
      });
    });
    transaction();
  }

  getTagsForSession(sessionId: number): Tag[] {
    return this.db.prepare(`
      SELECT t.* FROM tags t
      JOIN session_tags st ON t.id = st.tag_id
      WHERE st.session_id = ?
      ORDER BY t.sort_order
    `).all(sessionId) as Tag[];
  }

  getTagsForPlan(planId: number): Tag[] {
    return this.db.prepare(`
      SELECT t.* FROM tags t
      JOIN plan_tags pt ON t.id = pt.tag_id
      WHERE pt.plan_id = ?
      ORDER BY t.sort_order
    `).all(planId) as Tag[];
  }
}
