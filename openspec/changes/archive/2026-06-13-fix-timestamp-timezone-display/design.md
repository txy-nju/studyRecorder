## Context

当前系统中，`study_sessions` 表的两段时间戳使用了不同的时区格式：

| 字段 | 写入方式 | 格式 | 示例 |
|------|----------|------|------|
| `start_time` | SQLite `datetime('now','localtime')` | 本地时间，无时区标识 | `"2026-06-13 15:01:00"` |
| `end_time` | JS `new Date().toISOString()` | ISO 8601 UTC，带 `Z` 后缀 | `"2026-06-13T07:01:00.000Z"` |

在 UTC+8 时区，这两个字符串代表同一时刻。问题的核心链路：

1. **存储不一致**：`sessionRepository.create()` 用 SQLite 本地时间，`engine.stop()` 用 JS UTC
2. **显示基于字符串切片**：`StatsPage.tsx:273` 用 `.slice(0,16)` 直接截取，不做时区转换
3. **结果**：用户看到 `15:01 — 07:01`（UTC 时间在本地时间显示中产生倒挂）

`DayTimeline.tsx` 不受影响——它用 `new Date(isoStr).getHours()` 正确解析了两种格式。

## Goals / Non-Goals

**Goals:**
- 所有会话时间戳统一使用 ISO 8601 UTC 格式存储
- 显示层正确转换 UTC → 本地时间
- 迁移已有数据，不丢失信息
- 修复后新产生的记录不再有显示问题

**Non-Goals:**
- 不修改 `created_at` 等非关键时间字段（它们在 UI 中不被显示，风险收益不成比例）
- 不修改 `study_plans` 表的时间字段（未报告问题）
- 不添加时区选择功能（个人桌面应用，使用系统本地时区即可）

## Decisions

### Decision 1: 选择 ISO 8601 UTC 而非本地时间统一

**选择**: 全部改为 ISO 8601 UTC（`"2026-06-13T07:01:00.000Z"`）

**理由**:
- JS 原生支持：`new Date().toISOString()` 直接生成，`new Date(str)` 直接解析
- 带时区标识（`Z`）：不会产生歧义
- 与现有 `end_time` 格式一致，迁移只需处理 `start_time`
- 未来如果跨时区使用，数据不会出错

**备选方案**：统一为本地时间字符串
- 优点是不需要迁移 `start_time`
- 缺点是无时区标识，`new Date("2026-06-13 15:01:00")` 的解析行为在不同环境下可能不一致（虽然 V8 行为确定）

### Decision 2: 数据迁移策略

**选择**: 在应用启动时的 JS 层执行迁移（migration v2）

**理由**:
- SQLite 的 `datetime()` 函数无法处理 SQLite 本地时间字符串到 UTC 的转换（它不知道原始时区偏移）
- JS 的 `new Date("2026-06-13 15:01:00")` 会按运行环境的本地时区解析，然后 `.toISOString()` 即可得到正确 UTC，这正是我们需要的

**迁移判定条件**: `WHERE start_time NOT LIKE '%T%'`
- 旧格式 `"2026-06-13 15:01:00"` 不含 `T` → 需要转换
- 新格式 `"2026-06-13T07:01:00.000Z"` 含 `T` → 跳过
- 幂等安全：重复执行不会损坏数据

**迁移量级**: 本地桌面应用，单用户，数据量小（通常 < 10000 条），事务内执行，< 100ms。

### Decision 3: 显示层统一转换方式

**选择**: 所有显示点使用 `new Date(isoStr)` 解析后取本地时间

**理由**:
- 简单可靠，不引入额外依赖（如 `date-fns`、`dayjs`）
- 项目中 `DayTimeline.tsx` 和 `RecordPage.tsx` 已经这样做了，保持一致

**格式函数**:
```ts
function formatDisplayTime(isoStr: string): string {
  const d = new Date(isoStr);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${mo}-${day} ${h}:${mi}`;
}
```

## Risks / Trade-offs

| 风险 | 影响 | 缓解 |
|------|------|------|
| 迁移在启动时执行，若失败可能阻塞应用 | 中 | 迁移包装在 try-catch 中，失败时记录日志并继续（旧数据显示可能仍异常但应用不崩溃） |
| `new Date("2026-06-13 15:01:00")` 在非中国时区会解析为不同的 UTC 时刻 | 低 | 用户在中国使用，且迁移只执行一次；迁移后用 UTC 存储不再有此问题 |
| 迁移后数据库中同时存在新旧格式（如果迁移失败中途退出） | 低 | 使用事务确保原子性；WHERE 条件确保幂等 |

## Migration Plan

1. 在 `migrations.ts` 中新增 version 2 migration，包含 JS 端数据转换逻辑
2. 迁移在应用启动时、数据库连接建立后自动执行
3. **回滚策略**: 无自动回滚。如果出现问题，手动 SQL 将 `start_time` 从 ISO 格式转回：`datetime(start_time, 'localtime')`
4. **部署**: 用户关闭应用 → 替换安装包 → 启动应用即自动迁移
