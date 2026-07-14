## ADDED Requirements

### Requirement: 应用启动

系统 SHALL 以 Electron 桌面应用形式启动，用户通过快捷方式或开始菜单一键打开。

#### Scenario: 双击快捷方式启动

- **WHEN** 用户点击桌面快捷方式或开始菜单中的图标
- **THEN** 应用窗口打开，自动加载前端页面，显示日历首页

#### Scenario: 数据库自动初始化

- **WHEN** 应用首次启动时检测到数据库文件不存在
- **THEN** 系统自动创建 SQLite 数据库文件并执行建表语句，无需用户手动配置

#### Scenario: 数据库文件存在时直接启动

- **WHEN** 应用启动时检测到数据库文件已存在
- **THEN** 系统直接连接已有数据库，加载用户数据

### Requirement: 系统托盘

系统 SHALL 在 Windows 系统托盘中显示应用图标，支持最小化到托盘。

#### Scenario: 关闭窗口最小化到托盘

- **WHEN** 用户点击窗口的关闭按钮
- **THEN** 窗口隐藏到系统托盘，应用继续在后台运行，计时器不中断

#### Scenario: 托盘图标显示计时状态

- **WHEN** 计时器处于 running 状态
- **THEN** 系统托盘图标显示计时指示（如叠加小绿点），悬停时显示当前累计时长

#### Scenario: 从托盘恢复窗口

- **WHEN** 用户双击托盘图标或右键选择「显示窗口」
- **THEN** 应用窗口恢复显示

#### Scenario: 从托盘退出应用

- **WHEN** 用户右键托盘图标选择「退出」
- **THEN** 应用在所有操作安全后退出（如果计时器运行中，提示用户确认）

### Requirement: 窗口设置

系统 SHALL 提供合理的默认窗口设置。

#### Scenario: 窗口默认大小

- **WHEN** 应用首次启动
- **THEN** 窗口以 1200×800 像素的默认大小打开，用户可自由调整

#### Scenario: 记住窗口大小和位置

- **WHEN** 用户调整了窗口的大小或位置后关闭应用
- **THEN** 系统记住这些设置，下次启动时恢复

### Requirement: 退出前保护

系统 SHALL 在计时器运行中时阻止意外退出。

#### Scenario: 计时器运行时点击关闭

- **WHEN** 计时器处于 running 或 paused 状态，用户尝试关闭窗口或退出应用
- **THEN** 系统弹出确认对话框「计时器仍在运行，确定要退出吗？学习记录将会丢失。」，用户确认后才退出

#### Scenario: 计时器空闲时退出

- **WHEN** 计时器处于 idle 状态（无进行中的会话），用户关闭窗口
- **THEN** 窗口隐藏到托盘或直接退出（根据用户设置），不弹出确认

### Requirement: 开机自启选项

系统 SHALL 提供可配置的开机自动启动功能。

#### Scenario: 启用开机自启

- **WHEN** 用户在设置中开启「开机自动启动」
- **THEN** 应用在 Windows 启动时自动运行并最小化到托盘

#### Scenario: 禁用开机自启

- **WHEN** 用户在设置中关闭「开机自动启动」
- **THEN** 应用不再随系统启动

### Requirement: 本地数据存储

系统 SHALL 将用户数据存储在本地 SQLite 文件中，不依赖任何网络服务。

#### Scenario: 数据文件位置

- **WHEN** 应用首次启动
- **THEN** 数据库文件创建在用户的 AppData 目录下（`%APPDATA%/study-recorder/data.db`）

#### Scenario: 完全离线运行

- **WHEN** 应用运行
- **THEN** 所有功能（计时、规划、统计、日历）均在本地完成，无需任何网络连接

### Requirement: 设置管理

系统 SHALL 提供用户可配置的应用设置。

#### Scenario: 可配置项

- **WHEN** 用户打开设置页面
- **THEN** 系统展示：超时截断阈值（默认 4 小时）、空闲提醒间隔（默认 30 分钟）、开机自启（默认关）、关闭行为（最小化到托盘 / 直接退出）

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
