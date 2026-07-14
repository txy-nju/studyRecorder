## MODIFIED Requirements

### Requirement: 计时器状态机

系统 SHALL 实现一个学习计时器，支持以下状态转换：IDLE → RUNNING → PAUSED，RUNNING → COMPLETED，PAUSED → RUNNING，PAUSED → COMPLETED。

#### Scenario: 开始学习会话

- **WHEN** 用户输入学习内容（可选）和至少一个标签，然后点击"开始"
- **THEN** 系统创建一条新的学习会话记录（status=running, start_time=当前时间），计时器开始计时

#### Scenario: 暂停计时

- **WHEN** 计时器正在运行中，用户点击"暂停"
- **THEN** 系统暂停计时，会话状态变为 paused，记录当前累计学习时长（扣除所有历史暂停间隔后的实际时长），并记录本次暂停开始的时间点以便后续恢复时计算暂停间隔

#### Scenario: 恢复计时

- **WHEN** 计时器处于暂停状态，用户点击"继续"
- **THEN** 系统恢复计时，会话状态变回 running，将本次暂停的间隔时长（从暂停开始到恢复的时刻）累加到总暂停时长累加器中，后续 `getElapsedMs()` 计算为 `Date.now() - startTime - totalPausedMs`

#### Scenario: 多次暂停恢复后累计时长正确

- **WHEN** 计时器经过多次暂停和恢复（例如：运行 10min → 暂停 2min → 运行 5min → 暂停 1min → 运行 3min）
- **THEN** 系统显示的累计时长为实际运行时长之和（10 + 5 + 3 = 18min），不包含任何暂停间隔（2 + 1 = 3min）

#### Scenario: 结束学习会话

- **WHEN** 计时器处于运行或暂停状态，用户点击"结束"
- **THEN** 系统终止计时，会话状态变为 completed，记录 end_time 和 duration_ms（等于 `end_time - start_time - totalPausedMs`），将该会话保存为已完成记录

#### Scenario: 结束时不带标签

- **WHEN** 用户在未添加标签的情况下点击"开始"
- **THEN** 系统提示用户至少需要添加一个标签，不创建会话

### Requirement: 异常恢复

系统 SHALL 在应用启动时检测是否存在未正常结束的学习会话。

#### Scenario: 检测到运行中会话且未超时

- **WHEN** 应用启动时发现 status=running 的会话，且从 start_time 到当前时间的实际运行时长（即减去可能的已知暂停间隔后）未超过超时阈值
- **THEN** 系统提示「检测到上次未完成的学习会话，是否继续记录？」，用户可选择继续使用该会话或手动结束

#### Scenario: 检测到运行中会话且已超时

- **WHEN** 应用启动时发现 status=running 的会话，且从 start_time 到当前时间的实际运行时长已超过超时阈值
- **THEN** 系统自动按超时阈值截断该会话，状态标记为 timeout，提示用户「上一次的学习记录可能未正常结束，已自动截断。您可以调整实际结束时间。」

#### Scenario: 检测到暂停中会话

- **WHEN** 应用启动时发现 status=paused 的会话
- **THEN** 系统从数据库读取已保存的 duration_ms（暂停时保存的已学习时长）作为当前累计时长，告知用户该会话处于暂停状态，用户可选择继续或结束

### Requirement: 暂停空闲提醒

系统 SHALL 在计时器长时间处于暂停状态时提醒用户。

#### Scenario: 暂停过久提醒

- **WHEN** 计时器处于暂停状态，且单次暂停时长超过用户设定的空闲提醒间隔（默认 30 分钟）
- **THEN** 系统向用户发送通知，询问「是否仍在学习？是否需要结束本次记录？」

#### Scenario: 用户自定义空闲提醒间隔

- **WHEN** 用户在设置页面修改空闲提醒间隔
- **THEN** 系统保存新设置，后续使用新间隔进行检测
