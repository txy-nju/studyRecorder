## Why

当前计时器的时间显示绑定在主窗口内。一旦用户切换到其他应用（看视频、阅读文档、写代码），计时器就被遮挡，用户无法一目了然地看到当前学习时长。需要一个小巧的悬浮窗，始终置顶，让用户在任何时候都能瞥一眼计时进度。

## What Changes

- 新增一个独立的悬浮计时窗口（frameless + alwaysOnTop + resizable），加载 React 的 `/overlay` 路由
- 计时器启动时自动显示悬浮窗，计时器停止时自动隐藏（带短暂确认反馈）
- 用户可在悬浮窗上直接操作"暂停/继续"和"结束"
- 主窗口 RecordPage 增加切换按钮，用户可随时显示/隐藏悬浮窗
- 悬浮窗的位置和尺寸持久化保存，下次启动恢复
- 系统托盘右键菜单增加"显示/隐藏悬浮窗"选项

## Capabilities

### New Capabilities

- `floating-timer-overlay`: 悬浮计时窗口的创建、显示/隐藏、位置尺寸持久化、与主窗口的计时状态实时同步

### Modified Capabilities

- `study-timer`: 计时器启动/停止时联动悬浮窗自动显示/隐藏；悬浮窗上的操作按钮（暂停/继续/结束）直接影响计时器状态
- `desktop-shell`: 新增悬浮窗管理（创建 BrowserWindow、托盘菜单项、设置项 `overlay_*`）

## Impact

- **Main process**: `src/main/index.ts`（创建/管理 overlay BrowserWindow）、`src/main/overlay/window.ts`（新增 OverlayWindow 模块）
- **IPC**: `src/shared/ipc-channels.ts`（新增 overlay 频道）、`src/main/ipc/handlers.ts`（转发 timer 事件到 overlay）、`src/main/preload.ts`（暴露 overlay API）
- **Renderer**: `src/renderer/App.tsx`（新增 `/overlay` 路由）、`src/renderer/pages/OverlayPage.tsx`（新增悬浮窗 UI）、`src/renderer/pages/RecordPage.tsx`（新增切换按钮）
- **Settings**: `src/shared/types.ts`（新增 overlay 配置类型）、`src/renderer/pages/SettingsPage.tsx`（可选：默认尺寸设置）
- **数据库**: `settings` 表新增 `overlay_width`、`overlay_height`、`overlay_x`、`overlay_y` 四个键
- **依赖**: 无新增依赖，纯 Electron API
