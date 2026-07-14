## 1. 基础层：类型与 IPC 通道

- [x] 1.1 在 `src/shared/types.ts` 新增 `OverlayConfig` 接口（width, height, x, y）和默认值
- [x] 1.2 在 `src/shared/ipc-channels.ts` 新增 `OVERLAY_CHANNELS`（SHOW, HIDE, TOGGLE, GET_STATE, IS_OVERLAY_WINDOW）

## 2. 主进程：OverlayWindow 模块

- [x] 2.1 新建 `src/main/overlay/window.ts`，实现 `OverlayWindowManager` 类
- [x] 2.2 实现 `create()` 方法：创建 frameless + alwaysOnTop + resizable + skipTaskbar 的 BrowserWindow，加载 `index.html#/overlay`
- [x] 2.3 实现 `show()` / `hide()` / `toggle()` 方法
- [x] 2.4 实现 `destroy()` 方法
- [x] 2.5 监听 window 的 `move` 和 `resize` 事件，debounce 500ms 后保存位置到 settings
- [x] 2.6 监听 window 的 `close` 事件，阻止默认关闭行为，改为 hide

## 3. 主进程：集成与事件转发

- [x] 3.1 在 `src/main/index.ts` 中初始化 `OverlayWindowManager`，传入 settings 读取的默认尺寸/位置
- [x] 3.2 在 `src/main/index.ts` 中监听 `timerEngine.stateChange`：running → show overlay，idle → hide overlay
- [x] 3.3 修改 `src/main/ipc/handlers.ts`，将 timer 事件（tick, stateChange 等）同时转发到 overlay 窗口
- [x] 3.4 在 `src/main/ipc/handlers.ts` 注册 overlay IPC handler（SHOW, HIDE, TOGGLE, IS_OVERLAY_WINDOW）
- [x] 3.5 修改 `src/main/index.ts` 系统托盘右键菜单，增加"显示/隐藏悬浮窗"菜单项

## 4. Preload：暴露 Overlay API

- [x] 4.1 在 `src/main/preload.ts` 的 `ElectronAPI` 接口新增 `overlay` 对象（show, hide, toggle, isOverlayWindow）
- [x] 4.2 在 preload 中实现 overlay API 的 `ipcRenderer.invoke` 调用

## 5. 渲染进程：OverlayPage 组件

- [x] 5.1 新建 `src/renderer/pages/OverlayPage.tsx`，实现悬浮窗 UI
- [x] 5.2 实现计时显示区域（HH:MM:SS 大字体），顶栏设置 `-webkit-app-region: drag` 可拖拽
- [x] 5.3 实现暂停/继续按钮和结束按钮，按钮区域设置 `-webkit-app-region: no-drag`
- [x] 5.4 通过 `onTimerTick` 和 `onTimerStateChange` 同步计时状态
- [x] 5.5 实现停止确认反馈："✓ 已记录" 文本显示 1 秒后窗口自动隐藏
- [x] 5.6 检测当前窗口是否为 overlay 窗口（调用 `electronAPI.overlay.isOverlayWindow`），非 overlay 则重定向到 `/record`
- [x] 5.7 编写 OverlayPage 样式（暗色背景、紧凑布局、适配缩放）

## 6. 渲染进程：集成

- [x] 6.1 在 `src/renderer/App.tsx` 新增 `/overlay` 路由，指向 `OverlayPage`
- [x] 6.2 修改 `src/renderer/pages/RecordPage.tsx`，在计时器非 idle 状态下显示"隐藏/显示悬浮窗"切换按钮
- [x] 6.3 实现切换按钮逻辑：调用 `electronAPI.overlay.toggle()` 并维护本地显示状态

## 7. 持久化与设置

- [x] 7.1 确保 `SettingsRepository` 支持 overlay 相关 key（overlay_width, overlay_height, overlay_x, overlay_y），若不存在使用默认值
- [x] 7.2 在 `src/renderer/pages/SettingsPage.tsx` 可选：增加悬浮窗默认尺寸设置项

## 8. 边缘场景与收尾

- [x] 8.1 处理应用退出时正确清理 overlay 窗口
- [x] 8.2 处理异常恢复对话框显示时悬浮窗的行为（暂停 tick 事件直到用户做出选择）
- [ ] 8.3 端到端手动测试：启动计时 → 悬浮窗出现 → 暂停/继续/结束 → 主窗口同步 → 位置恢复
