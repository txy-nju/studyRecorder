import React from 'react';
import type { CalendarDayData, StudySession, StudyPlan } from '../../shared/types';

interface DayTimelineProps {
  date: string;
  data: CalendarDayData | undefined;
  onClose: () => void;
}

const DayTimeline: React.FC<DayTimelineProps> = ({ date, data, onClose }) => {
  const formatTime = (isoStr: string): string => {
    const d = new Date(isoStr);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const formatDuration = (ms: number): string => {
    const minutes = Math.round(ms / 60000);
    if (minutes >= 60) {
      const h = Math.floor(minutes / 60);
      const m = minutes % 60;
      return m > 0 ? `${h}小时${m}分钟` : `${h}小时`;
    }
    return `${minutes}分钟`;
  };

  const plans = data?.plans || [];
  const sessions = data?.sessions || [];

  return (
    <div className="day-timeline card">
      <div className="day-timeline-header">
        <h3>{date}</h3>
        <button className="btn btn-sm" onClick={onClose}>✕ 关闭</button>
      </div>

      {/* Plans section */}
      <div className="timeline-section">
        <h4 className="timeline-section-title">📋 计划 ({plans.length})</h4>
        {plans.length === 0 ? (
          <div className="text-sm text-secondary">当日无学习计划</div>
        ) : (
          <div className="timeline-items">
            {plans.map(plan => (
              <div key={plan.id} className="timeline-item timeline-plan">
                <div className="timeline-item-marker" style={{
                  backgroundColor: plan.tags?.[0]?.color || '#6b7280',
                  opacity: 0.6,
                }} />
                <div className="timeline-item-content">
                  <div className="timeline-item-title">
                    {plan.title}
                    <span className={`badge badge-${plan.status}`}>
                      {plan.status === 'active' ? '进行中' : plan.status === 'completed' ? '已完成' : '已取消'}
                    </span>
                  </div>
                  {plan.description && (
                    <div className="text-sm text-secondary">{plan.description}</div>
                  )}
                  <div className="flex gap-2 mt-2">
                    {plan.tags?.map(tag => (
                      <span key={tag.id} className="tag-chip" style={{ backgroundColor: tag.color }}>
                        {tag.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sessions section */}
      <div className="timeline-section">
        <h4 className="timeline-section-title">✅ 已完成记录 ({sessions.length})</h4>
        {sessions.length === 0 ? (
          <div className="text-sm text-secondary">当日无学习记录</div>
        ) : (
          <div className="timeline-items">
            {sessions.map(session => (
              <div key={session.id} className="timeline-item timeline-session">
                <div className="timeline-item-marker" style={{
                  backgroundColor: session.tags?.[0]?.color || '#3b82f6',
                }} />
                <div className="timeline-item-content">
                  <div className="timeline-item-title">
                    {session.content || '(无内容)'}
                  </div>
                  <div className="text-sm text-secondary">
                    {session.start_time ? formatTime(session.start_time) : '?'} —{' '}
                    {session.end_time ? formatTime(session.end_time) : '?'}{' '}
                    · {session.duration_ms ? formatDuration(session.duration_ms) : '?'}
                  </div>
                  <div className="flex gap-2 mt-2">
                    {session.tags?.map(tag => (
                      <span key={tag.id} className="tag-chip" style={{ backgroundColor: tag.color }}>
                        {tag.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DayTimeline;
