import { ipcMain, BrowserWindow } from 'electron';
import {
  TAG_CHANNELS,
  SESSION_CHANNELS,
  PLAN_CHANNELS,
  SETTINGS_CHANNELS,
  TIMER_EVENTS,
  OVERLAY_CHANNELS,
  CALENDAR_EVENTS,
} from '../../shared/ipc-channels';
import { TagRepository } from '../database/repositories/tagRepository';
import { SessionRepository } from '../database/repositories/sessionRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { TimerEngine } from '../timer/engine';
import { OverlayWindowManager } from '../overlay/window';

const tagRepo = new TagRepository();
const sessionRepo = new SessionRepository();
const planRepo = new PlanRepository();
const settingsRepo = new SettingsRepository();

export function registerIpcHandlers(
  timerEngine: TimerEngine,
  getMainWindow: () => BrowserWindow | null,
  overlayManager: OverlayWindowManager,
): void {
  // ---- Tags ----
  ipcMain.handle(TAG_CHANNELS.GET_ALL, () => tagRepo.getAll());
  ipcMain.handle(TAG_CHANNELS.GET_TREE, () => tagRepo.getTree());
  ipcMain.handle(TAG_CHANNELS.CREATE, (_e, data: { name: string; color: string; parent_id?: number | null }) =>
    tagRepo.create(data.name, data.color, data.parent_id ?? null)
  );
  ipcMain.handle(TAG_CHANNELS.UPDATE, (_e, data: { id: number; name?: string; color?: string; parent_id?: number | null }) =>
    tagRepo.update(data.id, data)
  );
  ipcMain.handle(TAG_CHANNELS.DELETE, (_e, id: number) => tagRepo.delete(id));
  ipcMain.handle(TAG_CHANNELS.CREATE_BY_PATH, (_e, data: { segments: string[]; color: string }) =>
    tagRepo.findOrCreateByPath(data.segments, data.color)
  );

  // ---- Sessions ----
  ipcMain.handle(SESSION_CHANNELS.START, (_e, data: { content?: string; tagIds: number[] }) => {
    const result = timerEngine.start(data.content || null, data.tagIds);
    notifyCalendarUpdate(getMainWindow());
    return result;
  });
  ipcMain.handle(SESSION_CHANNELS.PAUSE, () => timerEngine.pause());
  ipcMain.handle(SESSION_CHANNELS.RESUME, () => timerEngine.resume());
  ipcMain.handle(SESSION_CHANNELS.STOP, () => {
    const result = timerEngine.stop();
    notifyCalendarUpdate(getMainWindow());
    return result;
  });
  ipcMain.handle(SESSION_CHANNELS.UPDATE, (_e, data: any) => sessionRepo.update(data.id, data));
  ipcMain.handle(SESSION_CHANNELS.DELETE, (_e, id: number) => sessionRepo.delete(id));
  ipcMain.handle(SESSION_CHANNELS.GET_BY_RANGE, (_e, startDate: string, endDate: string) =>
    sessionRepo.getByRange(startDate, endDate)
  );
  ipcMain.handle(SESSION_CHANNELS.GET_BY_DATE, (_e, date: string) => sessionRepo.getByDate(date));
  ipcMain.handle(SESSION_CHANNELS.GET_RUNNING, () => sessionRepo.getRunning());
  ipcMain.handle(SESSION_CHANNELS.GET_ALL, () => sessionRepo.getAll());

  // ---- Plans ----
  ipcMain.handle(PLAN_CHANNELS.GET_ALL, () => {
    const plans = planRepo.getAll();
    return plans.map(p => ({
      ...p,
      completionRate: p.type === 'quantitative' ? planRepo.getCompletionRate(p.id) : undefined,
    }));
  });
  ipcMain.handle(PLAN_CHANNELS.GET_BY_DATE, (_e, date: string) => planRepo.getByDate(date));
  ipcMain.handle(PLAN_CHANNELS.CREATE, (_e, data: any) => planRepo.create(data));
  ipcMain.handle(PLAN_CHANNELS.UPDATE, (_e, data: any) => {
    const { id, ...rest } = data;
    return planRepo.update(id, rest);
  });
  ipcMain.handle(PLAN_CHANNELS.DELETE, (_e, id: number) => planRepo.delete(id));
  ipcMain.handle(PLAN_CHANNELS.TOGGLE_STATUS, (_e, id: number, status: string) =>
    planRepo.updateStatus(id, status as any)
  );

  // ---- Settings ----
  ipcMain.handle(SETTINGS_CHANNELS.GET, (_e, key: string) => settingsRepo.get(key));
  ipcMain.handle(SETTINGS_CHANNELS.GET_ALL, () => settingsRepo.getAll());
  ipcMain.handle(SETTINGS_CHANNELS.SET, (_e, key: string, value: any) => settingsRepo.set(key, value));

  // ---- Overlay ----
  ipcMain.handle(OVERLAY_CHANNELS.SHOW, () => {
    overlayManager.show();
    return true;
  });
  ipcMain.handle(OVERLAY_CHANNELS.HIDE, () => {
    overlayManager.hide();
    return true;
  });
  ipcMain.handle(OVERLAY_CHANNELS.TOGGLE, () => {
    return overlayManager.toggle();
  });
  ipcMain.handle(OVERLAY_CHANNELS.GET_STATE, () => {
    return {
      isVisible: overlayManager.isVisible,
      isManuallyHidden: overlayManager.isManuallyHidden,
    };
  });
  ipcMain.handle(OVERLAY_CHANNELS.IS_OVERLAY_WINDOW, (event) => {
    // Check if the calling window is the overlay window
    const senderWindow = BrowserWindow.fromWebContents(event.sender);
    const overlayWindow = overlayManager.getWindow();
    return senderWindow !== null && senderWindow === overlayWindow;
  });

  // ---- Timer events forwarding (main window + overlay) ----
  timerEngine.on('tick', (data) => {
    const mainWin = getMainWindow();
    if (mainWin) mainWin.webContents.send(TIMER_EVENTS.TICK, data);
    const overlayWin = overlayManager.getWindow();
    if (overlayWin) overlayWin.webContents.send(TIMER_EVENTS.TICK, data);
  });
  timerEngine.on('timeout', (data) => {
    const mainWin = getMainWindow();
    if (mainWin) mainWin.webContents.send(TIMER_EVENTS.TIMEOUT, data);
    const overlayWin = overlayManager.getWindow();
    if (overlayWin) overlayWin.webContents.send(TIMER_EVENTS.TIMEOUT, data);
  });
  timerEngine.on('stateChange', (data) => {
    const mainWin = getMainWindow();
    if (mainWin) mainWin.webContents.send(TIMER_EVENTS.STATE_CHANGE, data);
    const overlayWin = overlayManager.getWindow();
    if (overlayWin) overlayWin.webContents.send(TIMER_EVENTS.STATE_CHANGE, data);
  });
  timerEngine.on('sessionCompleted', () => {
    const mainWin = getMainWindow();
    if (mainWin) {
      mainWin.webContents.send(TIMER_EVENTS.SESSION_COMPLETED);
      notifyCalendarUpdate(mainWin);
    }
    const overlayWin = overlayManager.getWindow();
    if (overlayWin) {
      overlayWin.webContents.send(TIMER_EVENTS.SESSION_COMPLETED);
    }
  });
}

function notifyCalendarUpdate(win: BrowserWindow | null): void {
  if (win) {
    win.webContents.send(CALENDAR_EVENTS.DATA_UPDATED);
  }
}
