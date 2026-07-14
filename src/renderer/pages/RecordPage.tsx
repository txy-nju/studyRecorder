import React, { useState, useEffect, useCallback } from 'react';
import type { TimerStateData, Tag, TagTreeNode } from '../../shared/types';
import TagSelector from '../components/TagSelector';

const RecordPage: React.FC = () => {
  const [timerState, setTimerState] = useState<TimerStateData>({
    state: 'idle',
    sessionId: null,
    content: null,
    tagIds: [],
    elapsedMs: 0,
    startTime: null,
  });
  const [content, setContent] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [abnormalSession, setAbnormalSession] = useState<any>(null);
  const [showAbnormalModal, setShowAbnormalModal] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(false);

  // Load initial timer state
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
        setContent(session.content || '');
        setSelectedTagIds((session.tags || []).map((t: any) => t.id));
      }
    });

    // Listen for abnormal exit events via preload API
    const unsubAbnormal = window.electronAPI?.onAbnormalExit((data: any) => {
      setAbnormalSession(data);
      setShowAbnormalModal(true);
    });

    return () => {
      unsubAbnormal?.();
    };
  }, []);

  // Listen for timer events
  useEffect(() => {
    const unsubTick = window.electronAPI?.onTimerTick((data: TimerStateData) => {
      setTimerState(data);
    });
    const unsubState = window.electronAPI?.onTimerStateChange((data: TimerStateData) => {
      setTimerState(data);
      // Sync overlay visible state
      if (data.state === 'running' || data.state === 'paused') {
        setOverlayVisible(true);
      } else if (data.state === 'idle') {
        setOverlayVisible(false);
      }
    });
    const unsubTimeout = window.electronAPI?.onTimerTimeout((data: TimerStateData) => {
      alert(`学习时间已超过设定阈值，已自动截断。您可以手动调整结束时间。`);
    });

    return () => {
      unsubTick?.();
      unsubState?.();
      unsubTimeout?.();
    };
  }, []);

  const handleStart = async () => {
    if (selectedTagIds.length === 0) {
      alert('请至少选择一个学习标签');
      return;
    }
    try {
      await window.electronAPI?.sessions.start({ content: content || null, tagIds: selectedTagIds });
    } catch (err) {
      console.error('Failed to start session:', err);
    }
  };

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
      setContent('');
      setSelectedTagIds([]);
    } catch (err) {
      console.error('Failed to stop:', err);
    }
  };

  const handleToggleOverlay = async () => {
    try {
      const visible = await window.electronAPI?.overlay.toggle();
      setOverlayVisible(!!visible);
    } catch (err) {
      console.error('Failed to toggle overlay:', err);
    }
  };

  const formatTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleAbnormalContinue = async () => {
    if (abnormalSession?.id) {
      try {
        await window.electronAPI?.sessions.resume();
        setShowAbnormalModal(false);
        setAbnormalSession(null);
      } catch (err) {
        // Session needs to be resumed via resumeExisting
        setShowAbnormalModal(false);
      }
    }
  };

  const handleAbnormalEnd = async () => {
    if (abnormalSession?.id) {
      try {
        await window.electronAPI?.sessions.stop();
        setShowAbnormalModal(false);
        setAbnormalSession(null);
      } catch (err) {
        setShowAbnormalModal(false);
      }
    }
  };

  const isIdle = timerState.state === 'idle';
  const isRunning = timerState.state === 'running';
  const isPaused = timerState.state === 'paused';

  return (
    <div className="record-page">
      <div className="page-header">
        <h2>⏱️ 学习记录</h2>
      </div>

      <div className="record-container">
        {/* Timer Display */}
        <div className="card timer-card">
          <div className={`timer-circle ${isRunning ? 'running' : ''} ${isPaused ? 'paused' : ''}`}>
            <div className="timer-circle-inner">
              <span className="timer-circle-time">{formatTime(timerState.elapsedMs)}</span>
              <span className="timer-circle-state">
                {isIdle ? '准备开始' : isRunning ? '正在学习' : '已暂停'}
              </span>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="card record-controls">
          {/* Content input */}
          <div className="form-group">
            <label className="form-label">学习内容（可选）</label>
            <input
              type="text"
              className="form-input"
              placeholder="例如：线性代数第三章、看论文..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              disabled={!isIdle}
            />
          </div>

          {/* Tag selector */}
          <div className="form-group">
            <label className="form-label">学习标签 <span style={{ color: 'var(--color-danger)' }}>*</span></label>
            <TagSelector
              selectedTagIds={selectedTagIds}
              onChange={setSelectedTagIds}
              disabled={!isIdle}
            />
          </div>

          {/* Action buttons */}
          <div className="record-actions">
            {isIdle && (
              <button className="btn btn-primary btn-lg" onClick={handleStart}>
                ▶ 开始学习
              </button>
            )}
            {isRunning && (
              <>
                <button className="btn btn-lg" onClick={handlePause}>
                  ⏸ 暂停
                </button>
                <button className="btn btn-danger btn-lg" onClick={handleStop}>
                  ⏹ 结束
                </button>
              </>
            )}
            {isPaused && (
              <>
                <button className="btn btn-primary btn-lg" onClick={handleResume}>
                  ▶ 继续
                </button>
                <button className="btn btn-danger btn-lg" onClick={handleStop}>
                  ⏹ 结束
                </button>
              </>
            )}

            {/* Overlay toggle — visible when timer is running or paused */}
            {!isIdle && (
              <button className="btn btn-sm" onClick={handleToggleOverlay} style={{ marginTop: 8 }}>
                {overlayVisible ? '🙈 隐藏悬浮窗' : '📌 显示悬浮窗'}
              </button>
            )}
          </div>
        </div>

        {/* Session info */}
        {!isIdle && timerState.content && (
          <div className="card">
            <div className="card-header">当前记录</div>
            <div className="text-secondary">{timerState.content}</div>
            {timerState.startTime && (
              <div className="text-sm text-secondary mt-2">
                开始时间：{new Date(timerState.startTime).toLocaleTimeString('zh-CN')}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Abnormal exit modal */}
      {showAbnormalModal && abnormalSession && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>检测到未完成的学习记录</h3>
            </div>
            <div className="modal-body">
              {abnormalSession.isTimeout ? (
                <p>上一次的学习记录可能未正常结束（已超时自动截断）。您可以手动调整结束时间。</p>
              ) : (
                <p>检测到上次未完成的学习会话，是否继续记录？</p>
              )}
              <div className="mt-4">
                <strong>学习内容：</strong> {abnormalSession.content || '(无)'}
              </div>
              <div className="mt-2">
                <strong>记录时长：</strong> {formatTime(abnormalSession.elapsedMs)}
              </div>
            </div>
            <div className="modal-footer mt-4 flex gap-2" style={{ justifyContent: 'flex-end' }}>
              {!abnormalSession.isTimeout && (
                <button className="btn btn-primary" onClick={handleAbnormalContinue}>
                  继续记录
                </button>
              )}
              <button className="btn" onClick={handleAbnormalEnd}>
                {abnormalSession.isTimeout ? '知道了' : '结束记录'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RecordPage;
