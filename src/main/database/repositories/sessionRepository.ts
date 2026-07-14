import Database from 'better-sqlite3';
import { getDb } from '../connection';
import { StudySession, SessionStatus } from '../../../shared/types';
import { TagRepository } from './tagRepository';

export class SessionRepository {
  private db: Database.Database;
  private tagRepo: TagRepository;

  constructor() {
    this.db = getDb();
    this.tagRepo = new TagRepository();
  }

  getById(id: number): StudySession | undefined {
    const session = this.db.prepare('SELECT * FROM study_sessions WHERE id = ?').get(id) as StudySession | undefined;
    if (session) {
      session.tags = this.tagRepo.getTagsForSession(id);
    }
    return session;
  }

  getRunning(): StudySession | undefined {
    const session = this.db.prepare(
      "SELECT * FROM study_sessions WHERE status IN ('running', 'paused') ORDER BY start_time DESC LIMIT 1"
    ).get() as StudySession | undefined;
    if (session) {
      session.tags = this.tagRepo.getTagsForSession(session.id);
    }
    return session;
  }

  create(content: string | null, tagIds: number[]): StudySession {
    const now = new Date();
    const startTime = [
      now.getFullYear(),
      '-', String(now.getMonth() + 1).padStart(2, '0'),
      '-', String(now.getDate()).padStart(2, '0'),
      ' ', String(now.getHours()).padStart(2, '0'),
      ':', String(now.getMinutes()).padStart(2, '0'),
      ':', String(now.getSeconds()).padStart(2, '0'),
    ].join('');
    const result = this.db.prepare(
      "INSERT INTO study_sessions (content, start_time, status) VALUES (?, ?, 'running')"
    ).run(content, startTime);

    const sessionId = result.lastInsertRowid as number;
    this.setTags(sessionId, tagIds);
    return this.getById(sessionId)!;
  }

  updateStatus(id: number, status: SessionStatus, endTime?: string, pauseMs?: number): StudySession | undefined {
    if (endTime) {
      const session = this.getById(id);
      if (!session) return undefined;
      const startMs = new Date(session.start_time).getTime();
      const endMs = new Date(endTime).getTime();
      const durationMs = Math.max(0, endMs - startMs - (pauseMs ?? 0));

      this.db.prepare(
        'UPDATE study_sessions SET status = ?, end_time = ?, duration_ms = ? WHERE id = ?'
      ).run(status, endTime, durationMs, id);
    } else if (status === 'paused') {
      // Save current duration when pausing, accounting for accumulated pause time
      const session = this.getById(id);
      if (!session) return undefined;
      const startMs = new Date(session.start_time).getTime();
      const nowMs = Date.now();
      const durationMs = Math.max(0, nowMs - startMs - (pauseMs ?? 0));

      this.db.prepare(
        'UPDATE study_sessions SET status = ?, duration_ms = ? WHERE id = ?'
      ).run(status, durationMs, id);
    } else {
      this.db.prepare('UPDATE study_sessions SET status = ? WHERE id = ?').run(status, id);
    }

    return this.getById(id);
  }

  update(id: number, data: { content?: string; end_time?: string; tagIds?: number[] }): StudySession | undefined {
    const session = this.getById(id);
    if (!session) return undefined;

    if (data.content !== undefined) {
      this.db.prepare('UPDATE study_sessions SET content = ? WHERE id = ?').run(data.content, id);
    }
    if (data.end_time !== undefined) {
      const startMs = new Date(session.start_time).getTime();
      const endMs = new Date(data.end_time).getTime();
      const durationMs = Math.max(0, endMs - startMs);
      this.db.prepare(
        'UPDATE study_sessions SET end_time = ?, duration_ms = ? WHERE id = ?'
      ).run(data.end_time, durationMs, id);
    }
    if (data.tagIds !== undefined) {
      this.setTags(id, data.tagIds);
    }

    return this.getById(id);
  }

  delete(id: number): boolean {
    const result = this.db.prepare('DELETE FROM study_sessions WHERE id = ?').run(id);
    return result.changes > 0;
  }

  getByRange(startDate: string, endDate: string): StudySession[] {
    const sessions = this.db.prepare(`
      SELECT * FROM study_sessions
      WHERE start_time >= ? AND start_time < ?
      AND status IN ('completed', 'timeout')
      ORDER BY start_time DESC
    `).all(startDate, endDate) as StudySession[];

    sessions.forEach(s => {
      s.tags = this.tagRepo.getTagsForSession(s.id);
    });
    return sessions;
  }

  getByDate(date: string): StudySession[] {
    const nextDate = date + 'T23:59:59';
    const sessions = this.db.prepare(`
      SELECT * FROM study_sessions
      WHERE start_time >= ? AND start_time <= ?
      AND status IN ('completed', 'timeout')
      ORDER BY start_time DESC
    `).all(date, nextDate) as StudySession[];

    sessions.forEach(s => {
      s.tags = this.tagRepo.getTagsForSession(s.id);
    });
    return sessions;
  }

  getAll(): StudySession[] {
    const sessions = this.db.prepare(
      'SELECT * FROM study_sessions ORDER BY start_time DESC'
    ).all() as StudySession[];

    sessions.forEach(s => {
      s.tags = this.tagRepo.getTagsForSession(s.id);
    });
    return sessions;
  }

  private setTags(sessionId: number, tagIds: number[]): void {
    this.db.prepare('DELETE FROM session_tags WHERE session_id = ?').run(sessionId);
    const stmt = this.db.prepare('INSERT INTO session_tags (session_id, tag_id) VALUES (?, ?)');
    const transaction = this.db.transaction(() => {
      tagIds.forEach(tagId => stmt.run(sessionId, tagId));
    });
    transaction();
  }
}
