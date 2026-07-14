// IPC Channel constants — single source of truth for main and renderer

// Tags
export const TAG_CHANNELS = {
  GET_ALL: 'tag:getAll',
  GET_TREE: 'tag:getTree',
  CREATE: 'tag:create',
  UPDATE: 'tag:update',
  DELETE: 'tag:delete',
  REORDER: 'tag:reorder',
  CREATE_BY_PATH: 'tag:createByPath',
} as const;

// Study Sessions
export const SESSION_CHANNELS = {
  START: 'session:start',
  PAUSE: 'session:pause',
  RESUME: 'session:resume',
  STOP: 'session:stop',
  UPDATE: 'session:update',
  DELETE: 'session:delete',
  GET_BY_RANGE: 'session:getByRange',
  GET_BY_DATE: 'session:getByDate',
  GET_RUNNING: 'session:getRunning',
  GET_ALL: 'session:getAll',
} as const;

// Study Plans
export const PLAN_CHANNELS = {
  GET_ALL: 'plan:getAll',
  GET_BY_DATE: 'plan:getByDate',
  CREATE: 'plan:create',
  UPDATE: 'plan:update',
  DELETE: 'plan:delete',
  TOGGLE_STATUS: 'plan:toggleStatus',
} as const;

// Settings
export const SETTINGS_CHANNELS = {
  GET: 'settings:get',
  GET_ALL: 'settings:getAll',
  SET: 'settings:set',
} as const;

// Timer events (main → renderer push)
export const TIMER_EVENTS = {
  TICK: 'timer:tick',
  TIMEOUT: 'timer:timeout',
  IDLE_REMINDER: 'timer:idleReminder',
  STATE_CHANGE: 'timer:stateChange',
  SESSION_COMPLETED: 'timer:sessionCompleted',
} as const;

// Overlay (floating timer window)
export const OVERLAY_CHANNELS = {
  SHOW: 'overlay:show',
  HIDE: 'overlay:hide',
  TOGGLE: 'overlay:toggle',
  GET_STATE: 'overlay:getState',
  IS_OVERLAY_WINDOW: 'overlay:isOverlayWindow',
} as const;

// Calendar events
export const CALENDAR_EVENTS = {
  DATA_UPDATED: 'calendar:dataUpdated',
} as const;
