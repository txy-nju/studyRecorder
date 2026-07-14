import React, { useState, useEffect } from 'react';
import type { UserSettings } from '../../shared/types';

const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<UserSettings>({
    timeout_threshold_minutes: 240,
    idle_reminder_minutes: 30,
    auto_start: false,
    close_behavior: 'tray',
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const s = await window.electronAPI?.settings.getAll();
    if (s) setSettings(s);
  };

  const handleSave = async (key: string, value: any) => {
    await window.electronAPI?.settings.set(key, value);
    setSettings(prev => ({ ...prev, [key]: value }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const hours = Math.floor(settings.timeout_threshold_minutes / 60);
  const mins = settings.timeout_threshold_minutes % 60;

  return (
    <div className="settings-page">
      <div className="page-header">
        <h2>⚙️ 设置</h2>
        {saved && <span style={{ color: 'var(--color-success)', fontSize: 13 }}>✓ 已保存</span>}
      </div>

      {/* Timeout threshold */}
      <div className="card">
        <div className="card-header">⏰ 超时自动截断</div>
        <p className="text-sm text-secondary mb-4">
          当计时器连续运行超过此时间时，系统会自动截断并提醒你。防止忘记结束导致记录异常。
        </p>
        <div className="flex items-center gap-3">
          <input
            type="number"
            className="form-input"
            style={{ width: 80 }}
            min={1}
            max={24}
            value={hours}
            onChange={(e) => {
              const h = parseInt(e.target.value) || 0;
              handleSave('timeout_threshold_minutes', h * 60 + mins);
            }}
          />
          <span>小时</span>
          <input
            type="number"
            className="form-input"
            style={{ width: 80 }}
            min={0}
            max={59}
            value={mins}
            onChange={(e) => {
              const m = parseInt(e.target.value) || 0;
              handleSave('timeout_threshold_minutes', hours * 60 + m);
            }}
          />
          <span>分钟</span>
        </div>
      </div>

      {/* Idle reminder */}
      <div className="card">
        <div className="card-header">🔔 暂停空闲提醒</div>
        <p className="text-sm text-secondary mb-4">
          当你在学习中暂停后，超过此时间系统会提醒你是否仍需要继续。
        </p>
        <div className="flex items-center gap-3">
          <input
            type="number"
            className="form-input"
            style={{ width: 80 }}
            min={1}
            max={120}
            value={settings.idle_reminder_minutes}
            onChange={(e) => handleSave('idle_reminder_minutes', parseInt(e.target.value) || 30)}
          />
          <span>分钟</span>
        </div>
      </div>

      {/* Close behavior */}
      <div className="card">
        <div className="card-header">🪟 关闭行为</div>
        <p className="text-sm text-secondary mb-4">
          空闲时（无进行中的学习）关闭窗口的行为。
        </p>
        <select
          className="form-select"
          style={{ maxWidth: 300 }}
          value={settings.close_behavior}
          onChange={(e) => handleSave('close_behavior', e.target.value)}
        >
          <option value="tray">最小化到系统托盘（推荐）</option>
          <option value="exit">直接退出应用</option>
        </select>
      </div>

      {/* Auto start */}
      <div className="card">
        <div className="card-header">🚀 开机自启</div>
        <p className="text-sm text-secondary mb-4">
          系统启动时自动运行学习记录器。
        </p>
        <label className="flex items-center gap-3" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={settings.auto_start}
            onChange={(e) => handleSave('auto_start', e.target.checked)}
            style={{ width: 18, height: 18 }}
          />
          <span>启用开机自动启动</span>
        </label>
      </div>

      {/* Overlay default size */}
      <div className="card">
        <div className="card-header">🪟 悬浮窗默认尺寸</div>
        <p className="text-sm text-secondary mb-4">
          设置悬浮计时窗口的默认宽度和高度。位置会自动记忆你上次拖放的位置。
        </p>
        <div className="flex items-center gap-3">
          <input
            type="number"
            className="form-input"
            style={{ width: 80 }}
            min={200}
            max={600}
            value={(settings as any).overlay_width || 280}
            onChange={(e) => handleSave('overlay_width', parseInt(e.target.value) || 280)}
          />
          <span>×</span>
          <input
            type="number"
            className="form-input"
            style={{ width: 80 }}
            min={100}
            max={400}
            value={(settings as any).overlay_height || 150}
            onChange={(e) => handleSave('overlay_height', parseInt(e.target.value) || 150)}
          />
          <span>像素（宽度 × 高度）</span>
        </div>
      </div>

      {/* About */}
      <div className="card">
        <div className="card-header">ℹ️ 关于</div>
        <div className="text-sm text-secondary">
          <p>学习记录器 v1.0.0</p>
          <p>个人学习记录与规划工具</p>
          <p className="mt-2">数据存储位置：%APPDATA%/study-recorder/data.db</p>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
