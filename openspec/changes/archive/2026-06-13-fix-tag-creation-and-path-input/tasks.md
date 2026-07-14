## 1. 后端 —— findOrCreateByPath

- [x] 1.1 在 `tagRepository.ts` 中新增 `findOrCreateByPath(segments: string[], color: string)` 方法：逐段查找已有标签（name + parent_id 精确匹配），不存在则在事务中创建，返回叶子标签
- [x] 1.2 在 `tagRepository.ts` 中新增辅助方法 `findByNameAndParent(name: string, parentId: number | null)` 用于精确匹配
- [x] 1.3 在 `shared/ipc-channels.ts` 中新增 `CREATE_BY_PATH` 通道常量
- [x] 1.4 在 `ipc/handlers.ts` 中注册 `CREATE_BY_PATH` handler
- [x] 1.5 在 `preload.ts` 中暴露 `tags.createByPath` API
- [x] 1.6 在 `src/renderer/global.d.ts` 中更新 `ElectronAPI` 类型

## 2. 前端 —— 修复创建 + 路径输入

- [x] 2.1 在 `TagSelector.tsx` 的 `handleQuickCreate` 中添加 `window.electronAPI` 校验 + `try/catch` + `alert` 错误提示
- [x] 2.2 在搜索输入框中检测 `/` 字符，触发"路径创建模式"
- [x] 2.3 路径创建模式下显示树形预览（`segments.map(segment => '└─ ' + segment)`）
- [x] 2.4 点击路径创建按钮时调用 `tags.createByPath({ segments, color })` 而非 `tags.create`
- [x] 2.5 创建成功后自动选中叶子标签，重置 UI 状态

## 3. 验证

- [x] 3.1 测试单标签创建（无 `/`）——验证错误提示正常显示
- [x] 3.2 测试路径创建 "A/B/C" ——验证三级树正确建立
- [x] 3.3 测试路径创建 "A/B" 再次输入 "A/B/C" ——验证前两级复用、仅创建 C
- [x] 3.4 测试空值输入、尾部斜杠等边界情况
- [x] 3.5 运行 `npm run build` 确认无编译错误
