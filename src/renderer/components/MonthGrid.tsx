import React from 'react';
import type { CalendarDayData } from '../../shared/types';

interface MonthGridProps {
  year: number;
  month: number; // 1-12
  dayDataMap: Map<string, CalendarDayData>;
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

const MonthGrid: React.FC<MonthGridProps> = ({ year, month, dayDataMap, selectedDate, onSelectDate }) => {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  // Calculate grid
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const daysInMonth = lastDay.getDate();

  // Day of week: 0=Sun, 1=Mon... 6=Sat → we want 0=Mon, 6=Sun
  let startDayOfWeek = firstDay.getDay() - 1;
  if (startDayOfWeek < 0) startDayOfWeek = 6;

  const weeks: (number | null)[][] = [];
  let day = 1;
  for (let w = 0; w < 6; w++) {
    const week: (number | null)[] = [];
    for (let d = 0; d < 7; d++) {
      if ((w === 0 && d < startDayOfWeek) || day > daysInMonth) {
        week.push(null);
      } else {
        week.push(day);
        day++;
      }
    }
    weeks.push(week);
    if (day > daysInMonth) break;
  }

  const formatDate = (d: number): string => {
    return `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };

  const getTotalMinutes = (dateStr: string): number => {
    const data = dayDataMap.get(dateStr);
    if (!data) return 0;
    return data.sessions.reduce((sum, s) => sum + (s.duration_ms || 0), 0) / 60000;
  };

  const maxMinutes = Math.max(
    1,
    ...Array.from(dayDataMap.values()).map(d =>
      d.sessions.reduce((sum, s) => sum + (s.duration_ms || 0), 0) / 60000
    )
  );

  return (
    <div className="month-grid">
      {/* Header */}
      <div className="month-grid-header">
        {WEEKDAY_LABELS.map(label => (
          <div key={label} className="weekday-label">{label}</div>
        ))}
      </div>

      {/* Grid */}
      <div className="month-grid-body">
        {weeks.map((week, wi) => (
          <div key={wi} className="month-grid-week">
            {week.map((d, di) => {
              if (d === null) {
                return <div key={`empty-${di}`} className="day-cell day-cell-empty" />;
              }
              const dateStr = formatDate(d);
              const data = dayDataMap.get(dateStr);
              const totalMin = getTotalMinutes(dateStr);
              const isToday = dateStr === todayStr;
              const isSelected = dateStr === selectedDate;

              return (
                <div
                  key={dateStr}
                  className={`day-cell ${isToday ? 'day-today' : ''} ${isSelected ? 'day-selected' : ''}`}
                  onClick={() => onSelectDate(dateStr)}
                >
                  <div className="day-number">{d}</div>

                  {/* Plans (translucent bars) */}
                  {data?.plans && data.plans.length > 0 && (
                    <div className="day-plans">
                      {data.plans.slice(0, 2).map(plan => {
                        const tagColor = plan.tags?.[0]?.color || '#6b7280';
                        return (
                          <div
                            key={plan.id}
                            className="day-plan-bar"
                            style={{ backgroundColor: tagColor + '40', borderLeft: `3px solid ${tagColor}` }}
                            title={plan.title}
                          >
                            {plan.title}
                          </div>
                        );
                      })}
                      {data.plans.length > 2 && (
                        <div className="text-xs text-secondary">+{data.plans.length - 2} 更多</div>
                      )}
                    </div>
                  )}

                  {/* Session blocks */}
                  {data?.sessions && data.sessions.length > 0 && (
                    <div className="day-sessions">
                      {data.sessions.slice(0, 3).map(session => {
                        const tagColor = session.tags?.[0]?.color || '#3b82f6';
                        const widthPct = maxMinutes > 0 ? Math.max(8, (totalMin / maxMinutes) * 100) : 8;
                        return (
                          <div
                            key={session.id}
                            className="day-session-block"
                            style={{
                              backgroundColor: tagColor,
                              width: `${widthPct}%`,
                            }}
                            title={`${session.content || '(无内容)'} — ${Math.round((session.duration_ms || 0) / 60000)}分钟`}
                          />
                        );
                      })}
                    </div>
                  )}

                  {/* Total minutes indicator */}
                  {totalMin > 0 && (
                    <div className="day-total-min text-xs text-secondary">
                      {totalMin >= 60
                        ? `${Math.round(totalMin / 60)}h ${Math.round(totalMin % 60)}m`
                        : `${Math.round(totalMin)}m`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default MonthGrid;
