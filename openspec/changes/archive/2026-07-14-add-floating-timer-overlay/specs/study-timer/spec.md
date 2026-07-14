## MODIFIED Requirements

### Requirement: 实时计时反馈

系统 SHALL 在计时器运行期间向用户提供实时反馈。

#### Scenario: 计时进度显示

- **WHEN** 计时器处于 running 状态
- **THEN** 系统每秒更新主窗口和悬浮窗界面上的累计时长显示（格式：HH:MM:SS）

#### Scenario: 悬浮窗实时计时反馈

- **WHEN** 计时器处于 running 状态且悬浮窗可见
- **THEN** 悬浮窗每秒更新累计时长显示，与主窗口同步

#### Scenario: 导航栏常驻状态

- **WHEN** 用户从记录页面切换到其他页面（日历、统计等）
- **THEN** 导航栏或系统托盘仍然显示当前计时器状态和累计时长
