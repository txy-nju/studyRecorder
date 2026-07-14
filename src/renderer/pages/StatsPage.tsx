import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import type { StudySession, StudyPlan, Tag, TimeDimension, DailySummary, PeriodStats } from '../../shared/types';

type ViewType = 'week' | 'month' | 'quarter' | 'year';

const StatsPage: React.FC = () => {
  const [viewType, setViewType] = useState<ViewType>('week');
  const [offset, setOffset] = useState(0); // 0 = current, -1 = prev, etc.
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [selectedTagId, setSelectedTagId] = useState<number | null>(null);

  useEffect(() => { loadData(); }, [viewType, offset]);

  const loadData = async () => {
    const { startDate, endDate } = getDateRange();
    const [s, p, t] = await Promise.all([
      window.electronAPI?.sessions.getByRange(startDate, endDate + 'T23:59:59') || [],
      window.electronAPI?.plans.getAll() || [],
      window.electronAPI?.tags.getAll() || [],
    ]);
    setSessions(s || []);
    setPlans(p || []);
    setTags(t || []);
  };

  const getDateRange = () => {
    const now = new Date();
    const dayOfWeek = now.getDay() || 7; // 1=Mon, 7=Sun

    switch (viewType) {
      case 'week': {
        const monday = new Date(now);
        monday.setDate(now.getDate() - dayOfWeek + 1 + offset * 7);
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        return {
          startDate: monday.toISOString().slice(0, 10),
          endDate: sunday.toISOString().slice(0, 10),
        };
      }
      case 'month': {
        const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
        const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0);
        return {
          startDate: d.toISOString().slice(0, 10),
          endDate: lastDay.toISOString().slice(0, 10),
        };
      }
      case 'quarter': {
        const qStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 + offset * 3, 1);
        const qEnd = new Date(qStart.getFullYear(), qStart.getMonth() + 3, 0);
        return {
          startDate: qStart.toISOString().slice(0, 10),
          endDate: qEnd.toISOString().slice(0, 10),
        };
      }
      case 'year': {
        const y = new Date(now.getFullYear() + offset, 0, 1);
        const yEnd = new Date(y.getFullYear(), 11, 31);
        return {
          startDate: y.toISOString().slice(0, 10),
          endDate: yEnd.toISOString().slice(0, 10),
        };
      }
      default:
        return { startDate: '', endDate: '' };
    }
  };

  const periodLabel = useMemo(() => {
    const { startDate, endDate } = getDateRange();
    return `${startDate} ~ ${endDate}`;
  }, [viewType, offset]);

  const filteredSessions = useMemo(() => {
    if (!selectedTagId) return sessions;
    return sessions.filter(s =>
      (s.tags || []).some(t => t.id === selectedTagId)
    );
  }, [sessions, selectedTagId]);

  // Daily summary for bar chart
  const dailyData = useMemo(() => {
    const map = new Map<string, number>();
    filteredSessions.forEach(s => {
      const date = s.start_time.slice(0, 10);
      map.set(date, (map.get(date) || 0) + (s.duration_ms || 0) / 3600000);
    });
    return Array.from(map.entries())
      .map(([date, hours]) => ({ date: date.slice(5), hours: Math.round(hours * 10) / 10 }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredSessions]);

  // Tag distribution for pie chart
  const tagDistribution = useMemo(() => {
    const map = new Map<number, { name: string; color: string; ms: number }>();
    filteredSessions.forEach(s => {
      (s.tags || []).forEach(tag => {
        const existing = map.get(tag.id);
        if (existing) {
          existing.ms += (s.duration_ms || 0);
        } else {
          map.set(tag.id, { name: tag.name, color: tag.color, ms: (s.duration_ms || 0) });
        }
      });
    });
    const total = Array.from(map.values()).reduce((sum, v) => sum + v.ms, 0) || 1;
    return Array.from(map.values())
      .map(v => ({
        name: v.name,
        value: Math.round(v.ms / 3600000 * 10) / 10,
        color: v.color,
        percent: Math.round((v.ms / total) * 100),
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredSessions]);

  const totalHours = useMemo(() =>
    Math.round(filteredSessions.reduce((sum, s) => sum + (s.duration_ms || 0), 0) / 3600000 * 10) / 10,
    [filteredSessions]);

  // Active plans
  const activePlans = useMemo(() =>
    plans.filter(p => p.status === 'active'),
    [plans]);

  return (
    <div className="stats-page">
      <div className="page-header">
        <h2>📊 统计</h2>
        <div className="flex gap-2">
          {(['week', 'month', 'quarter', 'year'] as ViewType[]).map(v => (
            <button
              key={v}
              className={`btn btn-sm ${viewType === v ? 'btn-primary' : ''}`}
              onClick={() => { setViewType(v); setOffset(0); }}
            >
              {v === 'week' ? '周' : v === 'month' ? '月' : v === 'quarter' ? '季' : '年'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <button className="btn btn-sm" onClick={() => setOffset(o => o - 1)}>◀</button>
        <span style={{ fontWeight: 600 }}>{periodLabel}</span>
        <button className="btn btn-sm" onClick={() => setOffset(o => o + 1)}>▶</button>
        {offset !== 0 && (
          <button className="btn btn-sm" onClick={() => setOffset(0)}>回到当前</button>
        )}
      </div>

      {/* Summary */}
      <div className="card">
        <div className="card-header">总学习时长：<strong>{totalHours} 小时</strong></div>
      </div>

      {/* Bar Chart + Pie Chart */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Daily bar chart */}
        <div className="card">
          <div className="card-header">每日学习时长（小时）</div>
          {dailyData.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-text">暂无数据</div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="hours" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Tag distribution pie */}
        <div className="card">
          <div className="card-header">标签分布</div>
          {tagDistribution.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-text">暂无数据</div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={tagDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={90}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${percent}%`}
                >
                  {tagDistribution.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Goal completion */}
      {activePlans.length > 0 && (
        <div className="card mt-4">
          <div className="card-header">🎯 目标完成情况</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {activePlans.map(plan => (
              <div key={plan.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>
                    {plan.title}
                    <span className={`badge ${plan.type === 'quantitative' ? 'badge-active' : 'badge-completed'}`} style={{ marginLeft: 8 }}>
                      {plan.type === 'quantitative' ? '定量' : '定性'}
                    </span>
                  </span>
                  {plan.type === 'quantitative' && (
                    <span>{(plan as any).completionRate || 0}%</span>
                  )}
                </div>
                {plan.type === 'quantitative' && (
                  <div className="progress-bar">
                    <div
                      className="progress-bar-fill"
                      style={{
                        width: `${Math.min(100, (plan as any).completionRate || 0)}%`,
                        backgroundColor: 'var(--color-primary)',
                      }}
                    />
                  </div>
                )}
                {plan.type === 'qualitative' && plan.target_date && (
                  <span className="text-sm text-secondary">目标日期：{plan.target_date}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Session list */}
      <div className="card mt-4">
        <div className="card-header">详细记录 ({filteredSessions.length})</div>
        {filteredSessions.length === 0 ? (
          <div className="text-sm text-secondary">暂无记录</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredSessions.slice(0, 50).map(session => (
              <div key={session.id} style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: 8,
                background: 'var(--color-bg)',
              }}>
                <div>
                  <div>{session.content || '(无内容)'}</div>
                  <div className="text-sm text-secondary">
                    {session.start_time?.slice(0, 16)} — {session.end_time?.slice(0, 16) || '?'}
                    {' · '}{Math.round((session.duration_ms || 0) / 60000)} 分钟
                  </div>
                </div>
                <div className="flex gap-2">
                  {session.tags?.map(tag => (
                    <span
                      key={tag.id}
                      className="tag-chip"
                      style={{ backgroundColor: tag.color, cursor: 'pointer' }}
                      onClick={() => setSelectedTagId(selectedTagId === tag.id ? null : tag.id)}
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StatsPage;
