## 1. TimerEngine — 核心计时修正

- [x] 1.1 在 TimerEngine 类中新增私有字段 `totalPausedMs: number` 和 `pauseStartTime: number | null`，初始化为 0 和 null
- [x] 1.2 修改 `getElapsedMs()`：在 `state === 'running'` 分支中，返回 `Date.now() - startMs - this.totalPausedMs`
- [x] 1.3 修改 `pause()`：在设置 `this.pausedMs` 之后，记录 `this.pauseStartTime = Date.now()`
- [x] 1.4 修改 `resume()`：在恢复运行前，计算本次暂停间隔 `Date.now() - this.pauseStartTime!` 并累加到 `this.totalPausedMs`，然后重置 `this.pauseStartTime = null`
- [x] 1.5 修改 `start()`：确保 `totalPausedMs` 和 `pauseStartTime` 被重置为 0 / null
- [x] 1.6 修改 `stop()`：在重置状态前确保 `totalPausedMs` 和 `pauseStartTime` 被重置为 0 / null

## 2. SessionRepository — 数据库时长修正

- [x] 2.1 修改 `updateStatus(id, status, endTime?, pauseMs?)`：增加可选的 `pauseMs` 参数，当 `endTime` 存在时，`durationMs = endMs - startMs - (pauseMs ?? 0)`
- [x] 2.2 修改 `TimerEngine.stop()`：调用 `updateStatus` 时传入 `totalPausedMs` 作为 `pauseMs` 参数

## 3. 异常恢复修正

- [x] 3.1 修改 `recoverFromAbnormalExit()`：检测到 status=paused 的会话时，使用已保存的 `duration_ms` 作为实际时长（而非 `nowMs - startMs`）
- [x] 3.2 修改 `resumeExisting()`：重置 `totalPausedMs` 和 `pauseStartTime` 为初始值（因为从数据库恢复，不知道历史暂停细节，按已保存 duration_ms 作为基准继续）

## 4. 暂停空闲提醒实现

- [x] 4.1 在 TimerEngine 中新增 `private idleCheckIntervalId: NodeJS.Timeout | null` 字段
- [x] 4.2 在 `pause()` 中启动空闲检测定时器（每秒检查一次），在 `resume()` 和 `stop()` 中停止
- [x] 4.3 实现完整的 `checkIdleReminder()` 逻辑：当单次暂停时长（`Date.now() - pauseStartTime!`）超过 `idle_reminder_minutes` 时，触发 `idleReminder` 事件

## 5. 验证

- [ ] 5.1 手动测试：开始 → 运行 → 暂停 → 等待 → 恢复 → 停止，验证 duration_ms 等于实际运行时长（需用户运行应用手动验证）
- [ ] 5.2 手动测试：多次暂停/恢复循环，验证累计时长正确
- [ ] 5.3 手动测试：暂停超过空闲提醒阈值，验证提醒触发
