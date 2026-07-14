import { TimerState, TimerStateData } from '../../shared/types';
import { SessionRepository } from '../database/repositories/sessionRepository';
import { SettingsRepository } from '../database/repositories/settingsRepository';

function formatLocalTime(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${y}-${mo}-${day} ${h}:${mi}:${s}`;
}

export type TimerEventType = 'tick' | 'timeout' | 'idleReminder' | 'stateChange' | 'sessionCompleted';
export type TimerEventCallback = (data: TimerStateData) => void;

export class TimerEngine {
  private state: TimerState = 'idle';
  private sessionId: number | null = null;
  private content: string | null = null;
  private tagIds: number[] = [];
  private startTime: string | null = null;
  private pausedMs: number = 0; // Accumulated ms at last pause
  private totalPausedMs: number = 0; // Total accumulated pause duration across all pauses
  private pauseStartTime: number | null = null; // Timestamp when current pause began (ms)
  private intervalId: NodeJS.Timeout | null = null;
  private idleCheckIntervalId: NodeJS.Timeout | null = null;
  private listeners: Map<TimerEventType, TimerEventCallback[]> = new Map();
  private sessionRepo: SessionRepository;
  private settingsRepo: SettingsRepository;

  constructor() {
    this.sessionRepo = new SessionRepository();
    this.settingsRepo = new SettingsRepository();
  }

  on(event: TimerEventType, callback: TimerEventCallback): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
    return () => {
      const arr = this.listeners.get(event);
      if (arr) {
        const idx = arr.indexOf(callback);
        if (idx >= 0) arr.splice(idx, 1);
      }
    };
  }

  private emit(event: TimerEventType, data: TimerStateData): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(cb => cb(data));
    }
  }

  getState(): TimerState {
    return this.state;
  }

  getStateData(): TimerStateData {
    return {
      state: this.state,
      sessionId: this.sessionId,
      content: this.content,
      tagIds: this.tagIds,
      elapsedMs: this.getElapsedMs(),
      startTime: this.startTime,
    };
  }

  getElapsedMs(): number {
    if (this.state === 'running' && this.startTime) {
      const startMs = new Date(this.startTime).getTime();
      return Date.now() - startMs - this.totalPausedMs;
    }
    if (this.state === 'paused') {
      return this.pausedMs;
    }
    return this.sessionId
      ? (this.sessionRepo.getById(this.sessionId)?.duration_ms ?? 0)
      : 0;
  }

  start(content: string | null, tagIds: number[]): TimerStateData {
    if (this.state !== 'idle') {
      throw new Error('Cannot start: timer is not idle');
    }

    const session = this.sessionRepo.create(content, tagIds);
    this.state = 'running';
    this.sessionId = session.id;
    this.content = content;
    this.tagIds = tagIds;
    this.startTime = session.start_time;
    this.pausedMs = 0;
    this.totalPausedMs = 0;
    this.pauseStartTime = null;

    this.startTicking();
    this.emit('stateChange', this.getStateData());
    return this.getStateData();
  }

  pause(): TimerStateData {
    if (this.state !== 'running') {
      throw new Error('Cannot pause: timer is not running');
    }

    this.pausedMs = this.getElapsedMs();
    this.state = 'paused';
    this.pauseStartTime = Date.now();
    this.stopTicking();
    this.startIdleCheck();

    this.sessionRepo.updateStatus(this.sessionId!, 'paused', undefined, this.totalPausedMs);
    this.emit('stateChange', this.getStateData());
    return this.getStateData();
  }

  resume(): TimerStateData {
    if (this.state !== 'paused') {
      throw new Error('Cannot resume: timer is not paused');
    }

    this.state = 'running';
    // Accumulate the pause duration into totalPausedMs
    if (this.pauseStartTime !== null) {
      this.totalPausedMs += Date.now() - this.pauseStartTime;
      this.pauseStartTime = null;
    }
    this.stopIdleCheck();
    this.startTicking();

    this.sessionRepo.updateStatus(this.sessionId!, 'running');
    this.emit('stateChange', this.getStateData());
    return this.getStateData();
  }

  stop(): TimerStateData {
    if (this.state !== 'running' && this.state !== 'paused') {
      throw new Error('Cannot stop: timer is not active');
    }

    const endTime = formatLocalTime(new Date());
    this.stopTicking();
    this.stopIdleCheck();

    this.sessionRepo.updateStatus(this.sessionId!, 'completed', endTime, this.totalPausedMs);
    this.emit('sessionCompleted', this.getStateData());

    const finalData = this.getStateData();
    this.state = 'idle';
    this.sessionId = null;
    this.content = null;
    this.tagIds = [];
    this.startTime = null;
    this.pausedMs = 0;
    this.totalPausedMs = 0;
    this.pauseStartTime = null;

    this.emit('stateChange', this.getStateData());
    return finalData;
  }

  // Handle timeout — automatically cut off running session
  handleTimeout(): TimerStateData | null {
    if (this.state !== 'running') return null;

    const thresholdMinutes = this.settingsRepo.getNumber('timeout_threshold_minutes', 240);
    const elapsedMs = this.getElapsedMs();
    const thresholdMs = thresholdMinutes * 60 * 1000;

    if (elapsedMs >= thresholdMs) {
      const startDate = new Date(this.startTime!);
      const cutoffDate = new Date(startDate.getTime() + thresholdMs);
      const endTime = formatLocalTime(cutoffDate);

      this.stopTicking();
      this.stopIdleCheck();
      this.sessionRepo.updateStatus(this.sessionId!, 'timeout', endTime, this.totalPausedMs);

      const data = this.getStateData();
      this.emit('timeout', data);
      this.emit('sessionCompleted', data);

      this.state = 'idle';
      this.sessionId = null;
      this.content = null;
      this.tagIds = [];
      this.startTime = null;
      this.pausedMs = 0;
      this.totalPausedMs = 0;
      this.pauseStartTime = null;

      this.emit('stateChange', this.getStateData());
      return data;
    }

    return null;
  }

  // Handle idle reminder — check if paused for too long
  checkIdleReminder(): boolean {
    if (this.state !== 'paused' || this.pauseStartTime === null) return false;

    const reminderMinutes = this.settingsRepo.getNumber('idle_reminder_minutes', 30);
    const reminderMs = reminderMinutes * 60 * 1000;
    const pauseDurationMs = Date.now() - this.pauseStartTime;

    if (pauseDurationMs >= reminderMs) {
      this.emit('idleReminder', this.getStateData());
      // Stop the idle check after firing once to avoid repeated reminders
      this.stopIdleCheck();
      return true;
    }

    return false;
  }

  // Recovery on app start — check for dangling sessions
  recoverFromAbnormalExit(): {
    needsAction: boolean;
    session?: { id: number; content: string | null; startTime: string; elapsedMs: number; isTimeout: boolean };
  } {
    const running = this.sessionRepo.getRunning();
    if (!running) {
      return { needsAction: false };
    }

    const startMs = new Date(running.start_time).getTime();
    const nowMs = Date.now();

    const thresholdMinutes = this.settingsRepo.getNumber('timeout_threshold_minutes', 240);
    const thresholdMs = thresholdMinutes * 60 * 1000;

    // For paused sessions, use the saved duration_ms (which was correctly recorded at pause time).
    // For running sessions, wall-clock elapsed is the best we can do without pause history.
    const actualElapsedMs = running.status === 'paused'
      ? (running.duration_ms ?? 0)
      : (nowMs - startMs);

    if (actualElapsedMs >= thresholdMs) {
      // Auto-truncate: use the actual study time as the elapsed, cutoff at threshold
      const cutoffDate = new Date(startMs + thresholdMs);
      this.sessionRepo.updateStatus(running.id, 'timeout', formatLocalTime(cutoffDate));
      return {
        needsAction: true,
        session: {
          id: running.id,
          content: running.content,
          startTime: running.start_time,
          elapsedMs: thresholdMs,
          isTimeout: true,
        },
      };
    }

    return {
      needsAction: true,
      session: {
        id: running.id,
        content: running.content,
        startTime: running.start_time,
        elapsedMs: actualElapsedMs,
        isTimeout: false,
      },
    };
  }

  // User manually corrects end time for timeout session
  correctSessionEndTime(sessionId: number, newEndTime: string): void {
    this.sessionRepo.update(sessionId, { end_time: newEndTime });
    // Also update status from timeout to completed
    this.sessionRepo.updateStatus(sessionId, 'completed');
  }

  // Resume a dangling session
  resumeExisting(sessionId: number): TimerStateData {
    const session = this.sessionRepo.getById(sessionId);
    if (!session) throw new Error('Session not found');

    this.state = 'running';
    this.sessionId = session.id;
    this.content = session.content;
    this.tagIds = (session.tags || []).map(t => t.id);
    this.startTime = session.start_time;
    this.pausedMs = 0;
    // Set totalPausedMs so that getElapsedMs() starts from the saved duration_ms:
    // getElapsedMs() = Date.now() - startMs - totalPausedMs = session.duration_ms
    // => totalPausedMs = Date.now() - startMs - session.duration_ms
    const startMs = new Date(session.start_time).getTime();
    this.totalPausedMs = Math.max(0, Date.now() - startMs - (session.duration_ms ?? 0));
    this.pauseStartTime = null;

    this.sessionRepo.updateStatus(sessionId, 'running');
    this.startTicking();
    this.emit('stateChange', this.getStateData());
    return this.getStateData();
  }

  private startTicking(): void {
    if (this.intervalId) return;
    this.intervalId = setInterval(() => this.tick(), 1000);
  }

  private stopTicking(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private startIdleCheck(): void {
    if (this.idleCheckIntervalId) return;
    this.idleCheckIntervalId = setInterval(() => this.checkIdleReminder(), 1000);
  }

  private stopIdleCheck(): void {
    if (this.idleCheckIntervalId) {
      clearInterval(this.idleCheckIntervalId);
      this.idleCheckIntervalId = null;
    }
  }

  private tick(): void {
    if (this.state !== 'running') return;

    const data = this.getStateData();
    this.emit('tick', data);

    // Check timeout
    const thresholdMinutes = this.settingsRepo.getNumber('timeout_threshold_minutes', 240);
    const thresholdMs = thresholdMinutes * 60 * 1000;
    if (data.elapsedMs >= thresholdMs) {
      this.handleTimeout();
    }
  }
}
