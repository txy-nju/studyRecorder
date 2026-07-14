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
export type TimerState = 'idle' | 'running' | 'paused';
export interface TimerStateData {
    state: TimerState;
    sessionId: number | null;
    content: string | null;
    tagIds: number[];
    elapsedMs: number;
    startTime: string | null;
}
export interface UserSettings {
    timeout_threshold_minutes: number;
    idle_reminder_minutes: number;
    auto_start: boolean;
    close_behavior: 'tray' | 'exit';
}
export declare const DEFAULT_SETTINGS: UserSettings;
export interface TimeDimension {
    type: 'week' | 'month' | 'quarter' | 'year';
    startDate: string;
    endDate: string;
}
export interface DailySummary {
    date: string;
    totalMinutes: number;
    tagBreakdown: {
        tagId: number;
        tagName: string;
        color: string;
        minutes: number;
    }[];
}
export interface PeriodStats {
    totalMinutes: number;
    trendPercent: number | null;
    dailySummaries: DailySummary[];
    tagDistribution: {
        tagId: number;
        tagName: string;
        color: string;
        minutes: number;
        percent: number;
    }[];
}
export interface CalendarDayData {
    date: string;
    plans: StudyPlan[];
    sessions: StudySession[];
}
//# sourceMappingURL=types.d.ts.map