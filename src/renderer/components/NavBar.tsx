import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import type { TimerStateData } from '../../shared/types';

const navItems = [
  { path: '/calendar', label: '📅 日历', icon: '📅' },
  { path: '/record', label: '⏱️ 记录', icon: '⏱️' },
  { path: '/plans', label: '📋 规划', icon: '📋' },
  { path: '/stats', label: '📊 统计', icon: '📊' },
  { path: '/settings', label: '⚙️ 设置', icon: '⚙️' },
];

const NavBar: React.FC = () => {
  const location = useLocation();
  const [timerState, setTimerState] = useState<TimerStateData | null>(null);

  useEffect(() => {
    // Listen to timer state changes
    const unsubscribe = window.electronAPI?.onTimerStateChange((data: TimerStateData) => {
      setTimerState(data);
    });

    // Get initial timer state
    window.electronAPI?.sessions.getRunning().then((session: any) => {
      if (session) {
        const elapsedMs = session.duration_ms || 0;
        setTimerState({
          state: session.status === 'paused' ? 'paused' : 'running',
          sessionId: session.id,
          content: session.content,
          tagIds: (session.tags || []).map((t: any) => t.id),
          elapsedMs,
          startTime: session.start_time,
        });
      }
    });

    return () => {
      unsubscribe?.();
    };
  }, []);

  // Also listen to tick for running timer
  useEffect(() => {
    const unsubscribe = window.electronAPI?.onTimerTick((data: TimerStateData) => {
      setTimerState(data);
    });
    return () => unsubscribe?.();
  }, []);

  const formatTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <h1>学习记录器</h1>
      </div>

      {/* Timer status indicator */}
      {timerState && timerState.state !== 'idle' && (
        <div className={`navbar-timer ${timerState.state}`}>
          <div className="timer-status-dot" />
          <div className="timer-display">
            <span className="timer-time">{formatTime(timerState.elapsedMs)}</span>
            <span className="timer-label">
              {timerState.state === 'running' ? '记录中' : '已暂停'}
            </span>
          </div>
          {timerState.content && (
            <div className="timer-content">{timerState.content}</div>
          )}
        </div>
      )}

      <ul className="navbar-links">
        {navItems.map((item) => (
          <li key={item.path}>
            <NavLink
              to={item.path}
              className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label.replace(/^[^\s]+\s/, '')}</span>
            </NavLink>
          </li>
        ))}
      </ul>

      <div className="navbar-footer">
        <span className="version">v1.0.0</span>
      </div>
    </nav>
  );
};

export default NavBar;
