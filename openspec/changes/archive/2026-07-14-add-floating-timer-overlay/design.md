## Context

当前应用是单窗口 Electron 桌面应用（React + TypeScript + SQLite）。计时器引擎（`TimerEngine`）运行在主进程，每秒通过 IPC 推送 `timer:tick` 事件到渲染进程的 `RecordPage` 显示。

用户需要一个小巧的悬浮计时窗，脱离主窗口独立存在，始终置顶，可自由缩放。这需要新增第二个 `BrowserWindow`，与主窗口共享同一个 `TimerEngine` 的事件流。

## Goals / Non-Goals

**Goals:**
- 计时器启动时自动显示悬浮窗，停止时自动隐藏（带 1 秒确认反馈再消失）
- 悬浮窗 frameless、alwaysOnTop、resizable，只显示核心计时信息
- 悬浮窗上提供暂停/继续和结束按钮
- 主窗口 RecordPage 提供显示/隐藏悬浮窗的切换按钮
- 悬浮窗位置和尺寸持久化到 settings 表，下次启动恢复
- 暂停状态下悬浮窗保持显示，用户可在悬浮窗恢复或结束
- 系统托盘右键菜单增加"显示/隐藏悬浮窗"选项

**Non-Goals:**
- 圆形或其他非矩形形状（后续迭代）
- 悬浮窗上的学习内容编辑
- 多悬浮窗支持
- 透明度/皮肤/主题自定义
- 全局快捷键（后续迭代）

## Decisions

### 1. 方案：独立 BrowserWindow 加载 HashRouter 路由

**选择**：创建第二个 `BrowserWindow`，加载 `index.html#/overlay`，复用同一份 React 构建产物和 preload 脚本。

**备选方案**：
- 纯 HTML 悬浮窗（不用 React）：更轻量但不一致，且无法复用组件和 IPC 基础设施
- 用 CSS `position: fixed` 模拟悬浮窗在主窗口内：完全不是独立窗口，失去 alwaysOnTop 意义

**理由**：HashRouter 天然支持 `#/overlay` 路由，零额外构建配置；复用 preload 意味着悬浮窗拥有完整的 `electronAPI`，可直接调用 `sessions.pause()` 等。

### 2. 事件同步：广播模式

**选择**：在 `handlers.ts` 中，timer 事件回调同时发送到主窗口和悬浮窗两个 `webContents`。

```typescript
// 当前：只发给主窗口
timerEngine.on('tick', (data) => {
  const win = getMainWindow();
  if (win) win.webContents.send(TIMER_EVENTS.TICK, data);
});

// 改为：广播到所有已知窗口
timerEngine.on('tick', (data) => {
  broadcastToAllWindows(TIMER_EVENTS.TICK, data);
});
```

**理由**：不改变 TimerEngine 的接口，只在事件转发层扩展。两个窗口各自独立订阅，互不影响。悬浮窗关闭时跳过 null 窗口。

### 3. 悬浮窗自动显示/隐藏逻辑

**选择**：监听 `stateChange` 事件，在主进程中集中控制。

| 事件 | 悬浮窗行为 |
|------|-----------|
| `idle → running` | 创建/显示悬浮窗 |
| `running → paused` | 保持显示不变 |
| `paused → running` | 保持显示不变 |
| `running/paused → idle`（用户主动结束） | 显示 "✓ 已记录" 1 秒后隐藏 |
| `running → idle`（超时截断） | 隐藏悬浮窗 |

**手动切换优先**：如果用户手动隐藏了悬浮窗（通过切换按钮），下一次计时启动时仍然自动显示（重置隐藏状态）。

### 4. 位置/尺寸持久化

**选择**：在 overlay window 的 `move` 和 `resize` 事件中，debounce 500ms 后写入 settings 表。

新增 settings key：
- `overlay_width`（默认 280）
- `overlay_height`（默认 150）
- `overlay_x`（默认屏幕右下角）
- `overlay_y`（默认屏幕右下角）

**理由**：复用现有 `settings` 表和 `SettingsRepository`，无需新增存储层。

### 5. 拖拽实现

**选择**：CSS `-webkit-app-region: drag` 用于拖拽区域，按钮区域设置 `-webkit-app-region: no-drag`。

**理由**：frameless 窗口没有原生标题栏，必须通过 CSS 指定可拖拽区域。这是 Electron 标准做法。

### 6. 悬浮窗确认反馈（停止时）

**选择**：用户点击"结束"后，悬浮窗显示 "✓ 已记录" 1 秒，然后自动隐藏。这 1 秒缓冲通过 `timer:stateChange` 事件中的状态变为 `idle` 来触发，在 OverlayPage 中用 `setTimeout` + 动画实现。

## Risks / Trade-offs

- **[双窗口同步延迟]**: IPC 是异步的，极端情况下悬浮窗和主窗口可能差 1 帧。 → 1 秒 tick 粒度下用户完全无感知。
- **[内存开销]**: 第二个 BrowserWindow 增加约 30-50MB 内存。 → 对于桌面应用是可接受的，且悬浮窗只在计时进行中才存在。
- **[focus 竞争]**: alwaysOnTop 窗口可能遮挡其他应用的控件。 → 设置窗口足够小（默认 280x150），用户可拖拽到不碍事的位置。
- **[HashRouter 路由冲突]**: 如果用户手动在地址栏输入 `#/overlay`，主窗口也会显示悬浮窗页面。 → OverlayPage 检测自己是否在 overlay 窗口（通过 IPC 查询或 URL query param），如果不是则重定向。
