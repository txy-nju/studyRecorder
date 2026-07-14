## Context

当前 `TimerEngine` 使用单一 `startTime` 作为计时原点，`getElapsedMs()` 在 running 状态下始终计算 `Date.now() - startTime`。暂停后 `startTime` 不变，恢复后直接重新计时，导致暂停期间的真实时间未被扣除。

涉及文件：
- `src/main/timer/engine.ts` — TimerEngine 类
- `src/main/database/repositories/sessionRepository.ts` — SessionRepository 类
- `src/shared/types.ts` — TimerStateData 接口

## Goals / Non-Goals

**Goals:**
- 修复 `getElapsedMs()` 使其正确反映实际学习时间（扣除所有暂停间隔）
- 修复 `SessionRepository.updateStatus()` 存储的 `duration_ms` 同样扣除暂停时长
- 修复 `recoverFromAbnormalExit()` 恢复暂停会话时的时长计算
- 实现 `checkIdleReminder()` 的暂停空闲提醒逻辑

**Non-Goals:**
- 不改变 `TimerStateData` 对外接口（renderer 无需改动）
- 不改变数据库 schema
- 不改变 UI 行为

## Decisions

### 决策 1: 使用 `totalPausedMs` 累加器方案

**选择**: 在 TimerEngine 中新增 `private totalPausedMs: number` 和 `private pauseStartTime: number | null` 两个字段。

```
时间线:
  startTime=T0
    运行 10min →
  pause(): pauseStartTime = T0+10min, pausedMs = 10min
    (暂停 5min...)
  resume(): totalPausedMs += Date.now() - pauseStartTime = 5min
    再运行 5min →
  getElapsedMs() = Date.now() - startTime - totalPausedMs
                 = 20min - 5min
                 = 15min ✅
```

**替代方案**: 每次 resume 时修改 `startTime`（把暂停时长加到 `startTime` 上）。不采用，因为 `startTime` 是最初开始时间，在 UI 中显示给用户，不应修改。

### 决策 2: 暂停时长通过 IPC 传递到 Repository

**选择**: `TimerEngine.stop()` 在调用 `sessionRepo.updateStatus(id, 'completed', endTime)` 时，额外通过 `sessionRepo.update(id, { end_time, pauseMs: totalPausedMs })` 传递暂停时长。或者在 `updateStatus` 中新增 `pauseMs` 参数。

实际方案：修改 `SessionRepository.updateStatus()` 签名，增加可选的 `pauseMs` 参数：
```
updateStatus(id, status, endTime?, pauseMs?)
```
当 `endTime` 和 `pauseMs` 都存在时：`durationMs = endMs - startMs - pauseMs`

### 决策 3: 抽离 formatLocalTime 到共享模块

`TimerEngine` 中的 `formatLocalTime()` 和 `SessionRepository.create()` 中的内联格式化逻辑重复，为保持一致性，复用现有实现即可，不改动。

## Risks / Trade-offs

- **[精度风险]** `totalPausedMs` 累加基于 `Date.now()`，如果系统时间在暂停期间被调整，可能导致计算偏差 → 缓解：`Date.now()` 使用单调时钟，不受系统时间调整影响
- **[并发风险]** TimerEngine 是单例，不存在并发问题
- **[兼容性]** `recoverFromAbnormalExit()` 对已有的 paused 会话无法知道之前的暂停时长（当时没有记录 `pauseMs`），只能按 `elapsed = now - startTime` 计算 → 缓解：这是历史数据限制，新会话行为正确即可
