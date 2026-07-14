## Why

计时器在用户暂停后继续计时——多次暂停/恢复后，显示的累计时长和最终存入数据库的 `duration_ms` 都没有扣除暂停期间经过的真实时间。这导致用户实际学习了 15 分钟，但因为中间暂停了 5 分钟，最终记录为 20 分钟。核心原因是 `getElapsedMs()` 在 running 状态下始终计算 `Date.now() - startTime`，而 `startTime` 从未因暂停而调整。

## What Changes

- **TimerEngine**: 新增 `totalPausedMs` 累加器追踪累计暂停时长，`getElapsedMs()` 在 running 状态下减去该累加值
- **SessionRepository.updateStatus()**: 保存 `duration_ms` 时同样扣除累计暂停时长，确保数据库记录准确
- **TimerEngine.recoverFromAbnormalExit()**: 恢复异常退出的会话时也正确处理暂停时长
- **暂停空闲提醒**: 修复当前长期暂停时 `checkIdleReminder()` 始终返回 false 的问题（现有代码未实现）

## Capabilities

### New Capabilities
<!-- No new capabilities — this is a bug fix, not a new feature -->

### Modified Capabilities
- `study-timer`: 修复暂停后 `getElapsedMs()` 未扣除暂停时长的 bug；修复 `checkIdleReminder()` 未实现的逻辑

## Impact

- `src/main/timer/engine.ts` — 核心修改：新增字段、修正 `getElapsedMs()`、`pause()`、`resume()`、`start()`、`stop()`、`recoverFromAbnormalExit()`、`checkIdleReminder()`
- `src/main/database/repositories/sessionRepository.ts` — `updateStatus()` 需要接收并扣除暂停时长
- `src/shared/types.ts` — 无需改动（类型定义不受影响）
- `src/renderer/pages/RecordPage.tsx` — 无需改动（通过 tick 事件获取的 `elapsedMs` 会正确）
