// Shared TypeScript types between main and renderer

// Tag
export interface Tag {
  id: number;
  name: string;
  color: string;
  parent_id: number | null;
  sort_order: number;
  created_at: string;
}

export interface TagTreeNode extends Tag {
  children: TagTreeNode[];
}

// Study Session
export type SessionStatus = 'running' | 'paused' | 'completed' | 'timeout';

export interface StudySession {
  id: number;
  content: string | null;
  start_time: string;
  end_time: string | null;
  duration_ms: number | null;
  status: SessionStatus;
  created_at: string;
  tags?: Tag[];
}

export interface CreateSessionInput {
  content?: string;
  tagIds: number[];
}

// Study Plan
export type PlanType = 'quantitative' | 'qualitative';
export type PlanStatus = 'active' | 'completed' | 'cancelled';

export interface StudyPlan {
  id: number;
  type: PlanType;
  title: string;
  description: string | null;
  target_hours: number | null;
  target_date: string;
  status: PlanStatus;
  completed_at: string | null;
  created_at: string;
  tags?: Tag[];
}

export interface CreatePlanInput {
  type: PlanType;
  title: string;
  description?: string;
  target_hours?: number;
  target_date: string;
  tagIds: number[];
}

export interface UpdatePlanInput extends Partial<CreatePlanInput> {
  id: number;
  status?: PlanStatus;
}

// Timer
export type TimerState = 'idle' | 'running' | 'paused';

export interface TimerStateData {
  state: TimerState;
  sessionId: number | null;
  content: string | null;
  tagIds: number[];
  elapsedMs: number;
  startTime: string | null;
}

// User Settings
export interface UserSettings {
  timeout_threshold_minutes: number;
  idle_reminder_minutes: number;
  auto_start: boolean;
  close_behavior: 'tray' | 'exit';
}

export const DEFAULT_SETTINGS: UserSettings = {
  timeout_threshold_minutes: 240, // 4 hours
  idle_reminder_minutes: 30,
  auto_start: false,
  close_behavior: 'tray',
};

// Statistics
export interface TimeDimension {
  type: 'week' | 'month' | 'quarter' | 'year';
  startDate: string;
  endDate: string;
}

export interface DailySummary {
  date: string;
  totalMinutes: number;
  tagBreakdown: { tagId: number; tagName: string; color: string; minutes: number }[];
}

export interface PeriodStats {
  totalMinutes: number;
  trendPercent: number | null; // compared to previous period, null if no previous data
  dailySummaries: DailySummary[];
  tagDistribution: { tagId: number; tagName: string; color: string; minutes: number; percent: number }[];
}

// Floating Timer Overlay
export interface OverlayConfig {
  width: number;
  height: number;
  x: number;
  y: number;
}

export const DEFAULT_OVERLAY_CONFIG: OverlayConfig = {
  width: 280,
  height: 150,
  x: -1, // -1 means use default position (bottom-right corner)
  y: -1,
};

// Calendar
export interface CalendarDayData {
  date: string;
  plans: StudyPlan[];
  sessions: StudySession[];
}
