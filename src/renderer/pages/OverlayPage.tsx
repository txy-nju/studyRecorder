import React, { useState, useEffect } from 'react';
import type { TimerStateData } from '../../shared/types';

const OverlayPage: React.FC = () => {
  const [timerState, setTimerState] = useState<TimerStateData>({
    state: 'idle',
    sessionId: null,
    content: null,
    tagIds: [],
    elapsedMs: 0,
    startTime: null,
  });
  const [showConfirmed, setShowConfirmed] = useState(false);

  // Listen for timer events
  useEffect(() => {
    const unsubTick = window.electronAPI?.onTimerTick((data: TimerStateData) => {
      setTimerState(data);
    });
    const unsubState = window.electronAPI?.onTimerStateChange((data: TimerStateData) => {
      setTimerState(data);

      // When timer stops, show confirmation then hide
      if (data.state === 'idle' && !showConfirmed) {
        setShowConfirmed(true);
        setTimeout(() => {
          window.electronAPI?.overlay.hide();
          setShowConfirmed(false);
        }, 1000);
      }
    });

    return () => {
      unsubTick?.();
      unsubState?.();
    };
  }, [showConfirmed]);

  // On mount, request current timer state (in case already running)
  useEffect(() => {
    window.electronAPI?.sessions.getRunning().then((session: any) => {
      if (session) {
        const elapsedMs = session.status === 'paused'
          ? (session.duration_ms || 0)
          : (Date.now() - new Date(session.start_time).getTime());
        setTimerState({
          state: session.status === 'paused' ? 'paused' : 'running',
          sessionId: session.id,
          content: session.content,
          tagIds: (session.tags || []).map((t: any) => t.id),
          elapsedMs,
          startTime: session.start_time,
        });
      }
    }).catch(() => {
      // preload not ready yet, will sync via tick events
    });
  }, []);

  const handlePause = async () => {
    try {
      await window.electronAPI?.sessions.pause();
    } catch (err) {
      console.error('Failed to pause:', err);
    }
  };

  const handleResume = async () => {
    try {
      await window.electronAPI?.sessions.resume();
    } catch (err) {
      console.error('Failed to resume:', err);
    }
  };

  const handleStop = async () => {
    try {
      await window.electronAPI?.sessions.stop();
    } catch (err) {
      console.error('Failed to stop:', err);
    }
  };

  const formatTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const isRunning = timerState.state === 'running';
  const isPaused = timerState.state === 'paused';
  const isIdle = timerState.state === 'idle';

  return (
    <div className="overlay-page">
      {/* Drag region */}
      <div className="overlay-drag-area" />

      {/* Confirmed feedback */}
      {showConfirmed ? (
        <div className="overlay-body overlay-confirmed">
          <div className="overlay-checkmark">✓ 已记录</div>
        </div>
      ) : (
        <div className="overlay-body">
          {/* Timer display */}
          <div className="overlay-time">{formatTime(timerState.elapsedMs)}</div>
          <div className="overlay-status">
            {isRunning ? '● 学习中' : isPaused ? '⏸ 已暂停' : isIdle ? '准备开始' : ''}
          </div>

          {/* Action buttons */}
          <div className="overlay-actions">
            {isRunning && (
              <button className="overlay-btn overlay-btn-pause" onClick={handlePause}>
                ⏸ 暂停
              </button>
            )}
            {isPaused && (
              <button className="overlay-btn overlay-btn-resume" onClick={handleResume}>
                ▶ 继续
              </button>
            )}
            {!isIdle && (
              <button className="overlay-btn overlay-btn-stop" onClick={handleStop}>
                ⏹ 结束
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default OverlayPage;
