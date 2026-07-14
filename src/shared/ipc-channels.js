"use strict";
// IPC Channel constants — single source of truth for main and renderer
Object.defineProperty(exports, "__esModule", { value: true });
exports.CALENDAR_EVENTS = exports.TIMER_EVENTS = exports.SETTINGS_CHANNELS = exports.PLAN_CHANNELS = exports.SESSION_CHANNELS = exports.TAG_CHANNELS = void 0;
// Tags
exports.TAG_CHANNELS = {
    GET_ALL: 'tag:getAll',
    GET_TREE: 'tag:getTree',
    CREATE: 'tag:create',
    UPDATE: 'tag:update',
    DELETE: 'tag:delete',
    REORDER: 'tag:reorder',
};
// Study Sessions
exports.SESSION_CHANNELS = {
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
};
// Study Plans
exports.PLAN_CHANNELS = {
    GET_ALL: 'plan:getAll',
    GET_BY_DATE: 'plan:getByDate',
    CREATE: 'plan:create',
    UPDATE: 'plan:update',
    DELETE: 'plan:delete',
    TOGGLE_STATUS: 'plan:toggleStatus',
};
// Settings
exports.SETTINGS_CHANNELS = {
    GET: 'settings:get',
    GET_ALL: 'settings:getAll',
    SET: 'settings:set',
};
// Timer events (main → renderer push)
exports.TIMER_EVENTS = {
    TICK: 'timer:tick',
    TIMEOUT: 'timer:timeout',
    IDLE_REMINDER: 'timer:idleReminder',
    STATE_CHANGE: 'timer:stateChange',
    SESSION_COMPLETED: 'timer:sessionCompleted',
};
// Calendar events
exports.CALENDAR_EVENTS = {
    DATA_UPDATED: 'calendar:dataUpdated',
};
//# sourceMappingURL=ipc-channels.js.map