## ADDED Requirements

### Requirement: 悬浮窗窗口管理

系统 SHALL 管理悬浮计时窗口的生命周期。

#### Scenario: 悬浮窗始终置顶

- **WHEN** 悬浮窗显示时
- **THEN** 悬浮窗始终位于其他应用窗口之上（alwaysOnTop）

#### Scenario: 悬浮窗不显示在任务栏

- **WHEN** 悬浮窗显示时
- **THEN** 悬浮窗不在 Windows 任务栏中占据独立条目（skipTaskbar）

#### Scenario: 悬浮窗关闭按钮无效

- **WHEN** 用户在悬浮窗上尝试使用系统关闭按钮（如 Alt+F4）
- **THEN** 悬浮窗仅隐藏而非销毁，计时器继续运行

### Requirement: 托盘菜单悬浮窗切换

系统 SHALL 在系统托盘右键菜单中提供悬浮窗的显示/隐藏选项。

#### Scenario: 托盘菜单显示悬浮窗

- **WHEN** 计时器运行中且悬浮窗已隐藏，用户右键托盘图标选择"显示悬浮窗"
- **THEN** 悬浮窗显示

#### Scenario: 托盘菜单隐藏悬浮窗

- **WHEN** 悬浮窗可见，用户右键托盘图标选择"隐藏悬浮窗"
- **THEN** 悬浮窗隐藏

### Requirement: 悬浮窗设置

系统 SHALL 在设置中持久化悬浮窗的位置和尺寸偏好。

#### Scenario: 保存悬浮窗尺寸和位置

- **WHEN** 用户调整悬浮窗的尺寸或位置
- **THEN** 系统将 overlay_width、overlay_height、overlay_x、overlay_y 保存到数据库 settings 表
