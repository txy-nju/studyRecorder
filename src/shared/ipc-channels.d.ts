export declare const TAG_CHANNELS: {
    readonly GET_ALL: "tag:getAll";
    readonly GET_TREE: "tag:getTree";
    readonly CREATE: "tag:create";
    readonly UPDATE: "tag:update";
    readonly DELETE: "tag:delete";
    readonly REORDER: "tag:reorder";
};
export declare const SESSION_CHANNELS: {
    readonly START: "session:start";
    readonly PAUSE: "session:pause";
    readonly RESUME: "session:resume";
    readonly STOP: "session:stop";
    readonly UPDATE: "session:update";
    readonly DELETE: "session:delete";
    readonly GET_BY_RANGE: "session:getByRange";
    readonly GET_BY_DATE: "session:getByDate";
    readonly GET_RUNNING: "session:getRunning";
    readonly GET_ALL: "session:getAll";
};
export declare const PLAN_CHANNELS: {
    readonly GET_ALL: "plan:getAll";
    readonly GET_BY_DATE: "plan:getByDate";
    readonly CREATE: "plan:create";
    readonly UPDATE: "plan:update";
    readonly DELETE: "plan:delete";
    readonly TOGGLE_STATUS: "plan:toggleStatus";
};
export declare const SETTINGS_CHANNELS: {
    readonly GET: "settings:get";
    readonly GET_ALL: "settings:getAll";
    readonly SET: "settings:set";
};
export declare const TIMER_EVENTS: {
    readonly TICK: "timer:tick";
    readonly TIMEOUT: "timer:timeout";
    readonly IDLE_REMINDER: "timer:idleReminder";
    readonly STATE_CHANGE: "timer:stateChange";
    readonly SESSION_COMPLETED: "timer:sessionCompleted";
};
export declare const CALENDAR_EVENTS: {
    readonly DATA_UPDATED: "calendar:dataUpdated";
};
//# sourceMappingURL=ipc-channels.d.ts.map