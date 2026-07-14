import React, { useState, useEffect, useCallback } from 'react';
import type { CalendarDayData, StudySession, StudyPlan } from '../../shared/types';
import MonthGrid from '../components/MonthGrid';
import DayTimeline from '../components/DayTimeline';

const CalendarPage: React.FC = () => {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [dayDataMap, setDayDataMap] = useState<Map<string, CalendarDayData>>(new Map());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedData, setSelectedData] = useState<CalendarDayData | undefined>(undefined);

  const loadMonthData = useCallback(async () => {
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);

    const startDate = `${firstDay.getFullYear()}-${String(firstDay.getMonth() + 1).padStart(2, '0')}-01`;
    const endDate = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;

    const sessions: StudySession[] = await window.electronAPI?.sessions.getByRange(startDate, endDate + 'T23:59:59') || [];
    const plans: StudyPlan[] = await window.electronAPI?.plans.getAll() || [];

    const map = new Map<string, CalendarDayData>();

    // Initialize all days
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      map.set(dateStr, { date: dateStr, plans: [], sessions: [] });
    }

    // Group sessions by date
    sessions.forEach(s => {
      const dateStr = s.start_time.slice(0, 10);
      const entry = map.get(dateStr);
      if (entry) {
        entry.sessions.push(s);
      }
    });

    // Group plans by target date
    plans.forEach(p => {
      if (p.target_date) {
        const entry = map.get(p.target_date);
        if (entry) {
          entry.plans.push(p);
        }
      }
    });

    setDayDataMap(map);
  }, [year, month]);

  useEffect(() => {
    loadMonthData();
  }, [loadMonthData]);

  // Listen for calendar data updates
  useEffect(() => {
    const unsubscribe = window.electronAPI?.onCalendarDataUpdated(() => {
      loadMonthData();
    });
    return () => unsubscribe?.();
  }, [loadMonthData]);

  const prevMonth = () => {
    if (month === 1) {
      setYear(y => y - 1);
      setMonth(12);
    } else {
      setMonth(m => m - 1);
    }
    setSelectedDate(null);
  };

  const nextMonth = () => {
    if (month === 12) {
      setYear(y => y + 1);
      setMonth(1);
    } else {
      setMonth(m => m + 1);
    }
    setSelectedDate(null);
  };

  const goToday = () => {
    const t = new Date();
    setYear(t.getFullYear());
    setMonth(t.getMonth() + 1);
    setSelectedDate(null);
  };

  const handleSelectDate = (dateStr: string) => {
    if (selectedDate === dateStr) {
      setSelectedDate(null);
      setSelectedData(undefined);
    } else {
      setSelectedDate(dateStr);
      setSelectedData(dayDataMap.get(dateStr));
    }
  };

  const monthNames = ['一月', '二月', '三月', '四月', '五月', '六月',
    '七月', '八月', '九月', '十月', '十一月', '十二月'];

  return (
    <div className="calendar-page">
      <div className="page-header">
        <h2>📅 日历</h2>
        <div className="flex items-center gap-3">
          <button className="btn btn-sm" onClick={prevMonth}>◀</button>
          <span style={{ fontSize: 16, fontWeight: 600, minWidth: 120, textAlign: 'center' }}>
            {year}年 {monthNames[month - 1]}
          </span>
          <button className="btn btn-sm" onClick={nextMonth}>▶</button>
          <button className="btn btn-sm" onClick={goToday}>今天</button>
        </div>
      </div>

      <div className="calendar-content">
        <MonthGrid
          year={year}
          month={month}
          dayDataMap={dayDataMap}
          selectedDate={selectedDate}
          onSelectDate={handleSelectDate}
        />
      </div>

      {selectedDate && (
        <DayTimeline
          date={selectedDate}
          data={selectedData}
          onClose={() => { setSelectedDate(null); setSelectedData(undefined); }}
        />
      )}
    </div>
  );
};

export default CalendarPage;
