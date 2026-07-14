import { contextBridge, ipcRenderer } from 'electron';
import {
  TAG_CHANNELS,
  SESSION_CHANNELS,
  PLAN_CHANNELS,
  SETTINGS_CHANNELS,
  TIMER_EVENTS,
  OVERLAY_CHANNELS,
  CALENDAR_EVENTS,
} from '../shared/ipc-channels';

export interface ElectronAPI {
  // Tags
  tags: {
    getAll: () => Promise<any>;
    getTree: () => Promise<any>;
    create: (data: any) => Promise<any>;
    update: (data: any) => Promise<any>;
    delete: (id: number) => Promise<any>;
    createByPath: (data: { segments: string[]; color: string }) => Promise<any>;
  };
  // Sessions
  sessions: {
    start: (data: any) => Promise<any>;
    pause: () => Promise<any>;
    resume: () => Promise<any>;
    stop: () => Promise<any>;
    update: (data: any) => Promise<any>;
    delete: (id: number) => Promise<any>;
    getByRange: (startDate: string, endDate: string) => Promise<any>;
    getByDate: (date: string) => Promise<any>;
    getRunning: () => Promise<any>;
    getAll: () => Promise<any>;
  };
  // Plans
  plans: {
    getAll: () => Promise<any>;
    getByDate: (date: string) => Promise<any>;
    create: (data: any) => Promise<any>;
    update: (data: any) => Promise<any>;
    delete: (id: number) => Promise<any>;
    toggleStatus: (id: number, status: string) => Promise<any>;
  };
  // Settings
  settings: {
    get: (key: string) => Promise<any>;
    getAll: () => Promise<any>;
    set: (key: string, value: any) => Promise<any>;
  };
  // Overlay
  overlay: {
    show: () => Promise<boolean>;
    hide: () => Promise<boolean>;
    toggle: () => Promise<boolean>;
    isOverlayWindow: () => Promise<boolean>;
  };
  // Timer events (main → renderer)
  onTimerTick: (callback: (data: any) => void) => () => void;
  onTimerTimeout: (callback: (data: any) => void) => () => void;
  onTimerIdleReminder: (callback: (data: any) => void) => () => void;
  onTimerStateChange: (callback: (data: any) => void) => () => void;
  onSessionCompleted: (callback: (data: any) => void) => () => void;
  onCalendarDataUpdated: (callback: () => void) => () => void;
  onAbnormalExit: (callback: (data: any) => void) => () => void;
}

const api: ElectronAPI = {
  tags: {
    getAll: () => ipcRenderer.invoke(TAG_CHANNELS.GET_ALL),
    getTree: () => ipcRenderer.invoke(TAG_CHANNELS.GET_TREE),
    create: (data) => ipcRenderer.invoke(TAG_CHANNELS.CREATE, data),
    update: (data) => ipcRenderer.invoke(TAG_CHANNELS.UPDATE, data),
    delete: (id) => ipcRenderer.invoke(TAG_CHANNELS.DELETE, id),
    createByPath: (data) => ipcRenderer.invoke(TAG_CHANNELS.CREATE_BY_PATH, data),
  },
  sessions: {
    start: (data) => ipcRenderer.invoke(SESSION_CHANNELS.START, data),
    pause: () => ipcRenderer.invoke(SESSION_CHANNELS.PAUSE),
    resume: () => ipcRenderer.invoke(SESSION_CHANNELS.RESUME),
    stop: () => ipcRenderer.invoke(SESSION_CHANNELS.STOP),
    update: (data) => ipcRenderer.invoke(SESSION_CHANNELS.UPDATE, data),
    delete: (id) => ipcRenderer.invoke(SESSION_CHANNELS.DELETE, id),
    getByRange: (startDate, endDate) => ipcRenderer.invoke(SESSION_CHANNELS.GET_BY_RANGE, startDate, endDate),
    getByDate: (date) => ipcRenderer.invoke(SESSION_CHANNELS.GET_BY_DATE, date),
    getRunning: () => ipcRenderer.invoke(SESSION_CHANNELS.GET_RUNNING),
    getAll: () => ipcRenderer.invoke(SESSION_CHANNELS.GET_ALL),
  },
  plans: {
    getAll: () => ipcRenderer.invoke(PLAN_CHANNELS.GET_ALL),
    getByDate: (date) => ipcRenderer.invoke(PLAN_CHANNELS.GET_BY_DATE, date),
    create: (data) => ipcRenderer.invoke(PLAN_CHANNELS.CREATE, data),
    update: (data) => ipcRenderer.invoke(PLAN_CHANNELS.UPDATE, data),
    delete: (id) => ipcRenderer.invoke(PLAN_CHANNELS.DELETE, id),
    toggleStatus: (id, status) => ipcRenderer.invoke(PLAN_CHANNELS.TOGGLE_STATUS, id, status),
  },
  settings: {
    get: (key) => ipcRenderer.invoke(SETTINGS_CHANNELS.GET, key),
    getAll: () => ipcRenderer.invoke(SETTINGS_CHANNELS.GET_ALL),
    set: (key, value) => ipcRenderer.invoke(SETTINGS_CHANNELS.SET, key, value),
  },
  overlay: {
    show: () => ipcRenderer.invoke(OVERLAY_CHANNELS.SHOW),
    hide: () => ipcRenderer.invoke(OVERLAY_CHANNELS.HIDE),
    toggle: () => ipcRenderer.invoke(OVERLAY_CHANNELS.TOGGLE),
    isOverlayWindow: () => ipcRenderer.invoke(OVERLAY_CHANNELS.IS_OVERLAY_WINDOW),
  },
  onTimerTick: (callback) => {
    const handler = (_event: any, data: any) => callback(data);
    ipcRenderer.on(TIMER_EVENTS.TICK, handler);
    return () => ipcRenderer.removeListener(TIMER_EVENTS.TICK, handler);
  },
  onTimerTimeout: (callback) => {
    const handler = (_event: any, data: any) => callback(data);
    ipcRenderer.on(TIMER_EVENTS.TIMEOUT, handler);
    return () => ipcRenderer.removeListener(TIMER_EVENTS.TIMEOUT, handler);
  },
  onTimerIdleReminder: (callback) => {
    const handler = (_event: any, data: any) => callback(data);
    ipcRenderer.on(TIMER_EVENTS.IDLE_REMINDER, handler);
    return () => ipcRenderer.removeListener(TIMER_EVENTS.IDLE_REMINDER, handler);
  },
  onTimerStateChange: (callback) => {
    const handler = (_event: any, data: any) => callback(data);
    ipcRenderer.on(TIMER_EVENTS.STATE_CHANGE, handler);
    return () => ipcRenderer.removeListener(TIMER_EVENTS.STATE_CHANGE, handler);
  },
  onSessionCompleted: (callback) => {
    const handler = (_event: any, data: any) => callback(data);
    ipcRenderer.on(TIMER_EVENTS.SESSION_COMPLETED, handler);
    return () => ipcRenderer.removeListener(TIMER_EVENTS.SESSION_COMPLETED, handler);
  },
  onCalendarDataUpdated: (callback) => {
    const handler = () => callback();
    ipcRenderer.on(CALENDAR_EVENTS.DATA_UPDATED, handler);
    return () => ipcRenderer.removeListener(CALENDAR_EVENTS.DATA_UPDATED, handler);
  },
  onAbnormalExit: (callback) => {
    const handler = (_event: any, data: any) => callback(data);
    ipcRenderer.on('timer:abnormalExit', handler);
    return () => ipcRenderer.removeListener('timer:abnormalExit', handler);
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
