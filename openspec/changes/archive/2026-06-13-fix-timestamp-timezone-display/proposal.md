## Why

统计页面和日历视图中的学习记录时间显示存在时区不一致问题：`start_time` 以本地时间存储（如 `"2026-06-13 15:01:00"`），`end_time` 以 UTC 存储（如 `"2026-06-13T07:01:00.000Z"`）。在中国（UTC+8），这两个值代表同一时刻，但 StatsPage 用字符串切片直接显示，导致用户看到 `2026-06-13 15:01 — 2026-06-13 07:01 · 0 分钟` 这样结束时间早于开始时间的混乱记录。统一所有时间戳为 ISO 8601 UTC 格式，从根本上消除此类问题。

## What Changes

- 将 `study_sessions.start_time` 从 SQLite 本地时间格式改为 ISO 8601 UTC 格式存储
- 迁移已有数据：将旧的本地时间 `start_time` 转换为 UTC ISO 字符串
- 修复 StatsPage 详细记录列表的时间显示（改用 `new Date()` 解析后格式化为本地时间）
- 修复 StatsPage 和 CalendarPage 中按日期分组时的时间提取方式
- DayTimeline 已正确使用 `new Date()` 解析，无需修改

## Capabilities

### New Capabilities

无。本变更为纯 Bug 修复，不引入新的用户功能。

### Modified Capabilities

无。现有的 spec 中已正确规定行为（显示正确的开始/结束时间），只是实现层未遵循。

## Impact

- **数据层**: `sessionRepository.create()` — `start_time` 生成方式变更；新增数据库迁移 v2
- **显示层**: `StatsPage.tsx:273`（详细记录时间）、`StatsPage.tsx:92`（日期分组）、`CalendarPage.tsx:34`（日期分组）
- **计时引擎**: 无需修改 — 已使用 `toISOString()`
- **现有数据**: 迁移脚本将转换所有历史 `start_time`，`end_time` 已是 UTC 无需处理
