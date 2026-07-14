## Context

当前标签创建在 `TagSelector` 组件中通过 `handleQuickCreate` 实现，存在三种静默失败路径：`window.electronAPI` 缺失、IPC 异常、后端返回空值。此外，标签创建不支持指定父级，用户必须分步创建多级标签。

现有代码结构：
- `TagRepository.create(name, color, parentId?)` — 创建单个标签
- `TagSelector.handleQuickCreate()` — 前端创建逻辑，无错误处理
- IPC 通道 `tag:create` — 后端 handler 直接映射到 `tagRepo.create`

## Goals / Non-Goals

**Goals:**
- 修复标签创建的静默失败，所有错误有可见的用户反馈
- 支持 `父标签/子标签` 路径语法，一键创建多级标签
- 路径中已存在的标签自动复用，不重复创建
- 叶子标签自动选中用于当前会话

**Non-Goals:**
- 不改变现有单标签创建行为（向后兼容）
- 不修改数据模型（仍用 parent_id 自引用）
- 不实现标签重命名冲突处理（路径创建时 name 重复即复用）

## Decisions

### 1. 路径解析策略：前端解析 + 后端逐段 findOrCreate

```
输入 "学科/数学/线性代数"
      │
      ▼ 前端 split('/')
["学科", "数学", "线性代数"]
      │
      ▼ IPC: createByPath({ segments, color })
      │
      ▼ 后端逐段处理
Iteration 1: findOrCreate("学科", parentId=null)     → tag_学科
Iteration 2: findOrCreate("数学", parentId=tag_学科)  → tag_数学
Iteration 3: findOrCreate("线性代数", parentId=tag_数学) → tag_线性代数
      │
      ▼ 返回叶子标签 tag_线性代数
```

**理由**: 路径解析放在前端可以提前做 UI 预览（显示树形结构），后端只负责数据库操作。`findOrCreate` 用事务保证原子性。

**备选**: 后端接收完整路径字符串自己 split——但前端无法提前预览树结构。

### 2. findOrCreate 查找匹配：精确匹配 name + parent_id

同一父级下不允许同名标签；不同父级下同名标签合法（如 "学科/数学" 和 "考研/数学"）。

```sql
-- 查找逻辑
SELECT * FROM tags WHERE name = ? AND (parent_id = ? OR (parent_id IS NULL AND ? IS NULL))
```

**理由**: 避免在 "学科/数学" 路径下错误复用 "考研/数学" 的标签。

### 3. 错误处理：try/catch + alert 用户反馈

```typescript
const handleQuickCreate = async () => {
  if (!newTagName.trim()) return;
  if (!window.electronAPI) {
    alert('应用未完全加载，请重启应用');
    return;
  }
  try {
    const created = await window.electronAPI.tags.create({...});
    if (created) {
      // success path
    } else {
      alert('创建标签失败，请重试');
    }
  } catch (err) {
    console.error('Tag creation failed:', err);
    alert('创建标签失败：' + (err instanceof Error ? err.message : '未知错误'));
  }
};
```

### 4. 路径输入 UI：搜索框检测 "/" 切换模式

当搜索词包含 "/" 时，UI 从"搜索模式"切换到"路径创建模式"：
- 显示路径树形预览
- 提供颜色选择（最末级标签的颜色，父级复用该颜色）
- 点击创建 → 调用 `createByPath`

## Risks / Trade-offs

| 风险 | 缓解 |
|------|------|
| 路径过深导致大量 DB 查询 | 单次请求内用事务完成，个人使用场景路径深度通常 ≤3，性能无影响 |
| 事务中创建父标签后子标签失败 | 事务回滚，整体失败返回错误 |
| 用户输入 "数学/" 尾部带斜杠 | 忽略空段，trim 每个 segment |

## Open Questions

- 路径创建时父标签颜色是否跟随子标签？→ 父标签首次创建时使用子标签相同颜色，已存在的父标签保持原色不变
