## Context

全新项目，无现有代码约束。构建一个基于 Electron 的个人学习记录桌面应用，数据本地存储（SQLite），面向单个用户。用户在讨论中已明确了计时器交互模型、标签多级层级、日历双层叠加、统计多维分析等需求。此设计文档聚焦于技术架构与关键决策。

## Goals / Non-Goals

**Goals:**
- 提供接近原生桌面应用的计时、规划、回顾体验
- 本地数据存储，无网络依赖，隐私完全归属用户
- 清晰的进程架构：主进程管理数据与计时器，渲染进程负责 UI
- 可打包为 Windows 安装程序，快捷方式一键启动

**Non-Goals:**
- 多用户 / 账号系统 / 云端同步
- macOS / Linux 构建（后续可扩展但不纳入首版）
- i18n（仅中文）
- 数据导出功能（后续阶段）

## Decisions

### 1. 进程架构：Main Process 持有计时器与数据库

```
┌──────────────────────────────────────────────────┐
│                 Main Process                      │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐   │
│  │  Timer   │  │  SQLite  │  │  Window/Tray   │   │
│  │  Engine  │  │  (better- │  │  Manager       │   │
│  │          │  │  sqlite3) │  │                │   │
│  └────┬─────┘  └────┬─────┘  └───────┬───────┘   │
│       │             │               │            │
│       └─────────────┼───────────────┘            │
│                     │ IPC (contextBridge)         │
├─────────────────────┼────────────────────────────┤
│                 Renderer Process                  │
│  ┌──────────────────┴─────────────────────────┐   │
│  │              React App                      │   │
│  │  Calendar │ Record │ Plans │ Stats │Settings│   │
│  └─────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────┘
```

**理由**: 计时器必须在主进程运行以确保窗口关闭/刷新时不中断。SQLite 通过 better-sqlite3 在主进程同步操作，通过 IPC 暴露给渲染进程。避免在渲染进程中使用 IndexedDB（无法保证跨窗口一致性）。

**备选方案**: 
- 全渲染进程方案（localStorage/IndexedDB）：计时器在窗口刷新时会丢失，不可接受
- 外部 Python 后端：增加启动复杂度，违背"一键启动"目标

### 2. 数据模型

```sql
-- 标签树：使用 parent_id 自引用实现多级层级
CREATE TABLE tags (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    color       TEXT NOT NULL DEFAULT '#3b82f6',
    parent_id   INTEGER REFERENCES tags(id) ON DELETE SET NULL,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- 学习会话
CREATE TABLE study_sessions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    content     TEXT,                          -- 学习内容描述
    start_time  TEXT NOT NULL,                 -- ISO 8601
    end_time    TEXT,                          -- ISO 8601, NULL 表示仍在进行中
    duration_ms INTEGER,                       -- 毫秒，结束时计算
    status      TEXT NOT NULL DEFAULT 'running', -- running | paused | completed | timeout
    created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- 会话-标签 多对多
CREATE TABLE session_tags (
    session_id  INTEGER REFERENCES study_sessions(id) ON DELETE CASCADE,
    tag_id      INTEGER REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (session_id, tag_id)
);

-- 学习计划
CREATE TABLE study_plans (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    type          TEXT NOT NULL DEFAULT 'quantitative', -- quantitative | qualitative
    title         TEXT NOT NULL,
    description   TEXT,
    target_hours  REAL,                       -- 定量目标的小时数，定性目标为 NULL
    target_date   TEXT,                        -- ISO 8601 date
    status        TEXT NOT NULL DEFAULT 'active', -- active | completed | cancelled
    completed_at  TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- 计划-标签 多对多
CREATE TABLE plan_tags (
    plan_id     INTEGER REFERENCES study_plans(id) ON DELETE CASCADE,
    tag_id      INTEGER REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (plan_id, tag_id)
);

-- 用户设置
CREATE TABLE user_settings (
    key         TEXT PRIMARY KEY,
    value       TEXT NOT NULL
);
```

**理由**:
- SQLite 作为单文件数据库，零配置，备份只需复制文件
- `duration_ms` 冗余存储避免每次查询重新计算
- `parent_id` 自引用实现灵活的标签树，避免固定层级限制
- 时间字段使用 ISO 8601 字符串，兼容 SQLite 没有原生 datetime 类型

**备选方案**:
- 标签使用 `path` 字段（如 "学科/数学/线性代数"）：查询灵活但重构分类时需批量更新
- 分离 TagCategory 表：增加复杂度但标签本身已通过 parent_id 实现了分类

### 3. 计时器引擎设计

```
状态转换：
  IDLE ──start(content, tags)──▶ RUNNING
  RUNNING ──pause()────────────▶ PAUSED
  PAUSED ──resume()────────────▶ RUNNING
  RUNNING ──stop()─────────────▶ COMPLETED
  PAUSED ──stop()──────────────▶ COMPLETED

后台检测（每秒 tick）：
  - 检查 RUNNING 是否超过 timeout_threshold → 触发 TIMEOUT 事件
  - 检查 PAUSED 是否超过 idle_reminder_interval → 触发 IDLE_REMINDER 事件
```

计时器在 Main Process 中用 `setInterval` 实现 1 秒 tick，每次 tick 更新累计时长并检查阈值。IPC 通道：
- `session:start` / `session:pause` / `session:resume` / `session:stop`：渲染进程调用
- `timer:tick`（每秒）/ `timer:timeout` / `timer:idle-reminder`：主进程推送

**异常恢复**: 应用启动时检查 `status='running'` 的会话：
1. 计算 `now - start_time`
2. 若超过 `timeout_threshold`：自动截断，`status = 'timeout'`，通知用户调整
3. 若未超过：提示用户「检测到未完成会话」，用户可选择继续或结束

### 4. 前端路由与页面结构

```
/                  → 重定向到 /calendar
/calendar          → 日历视图（默认首页）
/record            → 计时器 + 记录页面
/plans             → 规划管理
/stats             → 统计分析
/settings          → 设置
```

单页应用使用 React Router。左侧固定导航栏，右侧内容区域切换。计时器状态在导航栏中常驻显示。

### 5. 日历组件策略

自行实现日历组件，关键理由：
- 需要「双层叠加」渲染（计划层 + 记录层），第三方库不直接支持
- 数据量小（个人使用），无需虚拟滚动
- 交互定制性强（点击展开时间轴详情）

实现方案：
- MonthGrid 组件：7 列网格，每格内渲染 PlanBar（半透明标签色条）+ SessionBlock（实色标签色条）
- DayTimeline 组件：展开后的时间轴，纵向排列计划时间和实际记录

### 6. 图表库选择

选择 **Recharts**（基于 React 的声明式图表库）：
- 与 React 生态集成良好
- 支持柱状图（每日时长）、饼图（标签分布）、折线图（趋势）
- 可定制性满足需求
- 备选：Chart.js（命令式 API，需额外 wrapper）；ECharts（功能强但体积大，对个人应用过重）

### 7. 打包方案

使用 **electron-builder** 打包为 Windows NSIS 安装程序：
- 输出 `.exe` 安装程序，安装后创建桌面快捷方式
- 包含所有依赖，用户无需安装 Node.js 或任何运行时
- 自动更新可选（后续阶段）

## Risks / Trade-offs

| 风险 | 缓解措施 |
|------|---------|
| Electron 体积大（~150MB 安装包） | 用户已接受；可考虑后续迁移到 Tauri |
| better-sqlite3 需要 native 编译，Node 版本绑定 | 固定 Electron 版本，CI 中做编译验证 |
| 计时器在主进程 `setInterval` 可能不精确 | 存储 `start_time` 基准时间，`duration_ms` 基于时间差计算而非累加 tick |
| 单文件 SQLite 并发写入 | 单用户单窗口，无并发问题；所有写入通过主进程串行化 |
| 用户直接删除/移动数据库文件 | 启动时检测文件存在性，自动创建并初始化 |
| Windows 平台锁定 | 首版仅 Windows；Electron 本身跨平台，后续可用相同代码构建 macOS 版 |

## Open Questions

- 是否需要数据导出（CSV/JSON）？—— 首版不做，后续根据实际使用反馈决定
- 是否需要在系统日历（Outlook/Google Calendar）中同步？—— 首版不做，仅内置日历
- 标签颜色是否需要预置调色板还是完全自由选择？—— 预设 12 色基础调色板 + 自由选择
