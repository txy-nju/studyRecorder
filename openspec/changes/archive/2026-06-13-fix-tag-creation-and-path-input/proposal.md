## Why

标签创建功能存在 bug——用户输入名称并点击创建后无任何反应（缺少错误处理、IPC 失败静默吞掉）。此外，当前创建标签时无法指定父级层级，用户希望用 `标签1/标签2` 的简洁路径语法一键创建多级标签树。

## What Changes

- **修复** 标签创建的静默失败问题：添加 `try/catch` + `window.electronAPI` 校验 + 用户可见的错误提示
- **新增** 路径式标签创建：支持 `父标签/子标签` 语法，自动逐段 `findOrCreate`，构建多级层级
- **新增** 后端 `findOrCreateByPath` 方法：按路径逐段查找已有标签（name + parent_id 精确匹配），不存在则创建

## Capabilities

### New Capabilities

<!-- This change modifies existing tag-system; no new capabilities -->

### Modified Capabilities

- `tag-system`: 标签创建——新增路径语法支持 (`/` 分隔)、修复创建失败静默无反馈的 bug

## Impact

- `shared/ipc-channels.ts`: 新增 `CREATE_BY_PATH` 通道
- `shared/types.ts`: 新增 `CreateByPathInput` 类型
- `src/main/database/repositories/tagRepository.ts`: 新增 `findOrCreateByPath` 方法
- `src/main/ipc/handlers.ts`: 注册 `CREATE_BY_PATH` handler
- `src/main/preload.ts`: 暴露 `tags.createByPath` API
- `src/renderer/components/TagSelector.tsx`: 路径解析 UI + 错误处理 + 用户反馈
- `src/renderer/global.d.ts`: 更新 `ElectronAPI` 类型
