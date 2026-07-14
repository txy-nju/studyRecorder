import { app, BrowserWindow, Tray, Menu, nativeImage, dialog } from 'electron';
import path from 'path';
import log from 'electron-log';
import { getDb, closeDb } from './database/connection';
import { TimerEngine } from './timer/engine';
import { OverlayWindowManager } from './overlay/window';
import { registerIpcHandlers } from './ipc/handlers';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let timerEngine: TimerEngine;
let overlayManager: OverlayWindowManager;
let isQuitting = false;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    show: false,
  });

  // Load the renderer
  if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      // Check timer state
      const state = timerEngine.getState();
      if (state === 'running' || state === 'paused') {
        event.preventDefault();
        const choice = dialog.showMessageBoxSync(mainWindow!, {
          type: 'warning',
          title: '确认退出',
          message: '计时器仍在运行，确定要退出吗？学习记录将会丢失。',
          buttons: ['继续学习', '退出'],
          defaultId: 0,
          cancelId: 0,
        });
        if (choice === 1) {
          isQuitting = true;
          app.quit();
        }
      } else {
        // Check settings for close behavior
        mainWindow?.hide();
        event.preventDefault();
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray(): void {
  // Create a simple 16x16 icon using nativeImage
  const icon = nativeImage.createEmpty();

  // Build tray menu dynamically to reflect overlay state
  const buildTrayMenu = () => {
    const overlayVisible = overlayManager?.isVisible ?? false;
    return Menu.buildFromTemplate([
      {
        label: '显示窗口',
        click: () => {
          mainWindow?.show();
          mainWindow?.focus();
        },
      },
      {
        label: overlayVisible ? '隐藏悬浮窗' : '显示悬浮窗',
        click: () => {
          overlayManager?.toggle();
          // Rebuild menu to reflect new state
          if (tray) {
            tray.setContextMenu(buildTrayMenu());
          }
        },
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
  };

  tray = new Tray(icon);
  tray.setToolTip('学习记录器');
  tray.setContextMenu(buildTrayMenu());

  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  // Refresh tray menu when overlay state changes
  tray.on('right-click', () => {
    tray?.setContextMenu(buildTrayMenu());
  });
}

function checkAbnormalExit(): void {
  const result = timerEngine.recoverFromAbnormalExit();
  if (result.needsAction && result.session && mainWindow) {
    mainWindow.webContents.on('did-finish-load', () => {
      mainWindow?.webContents.send('timer:abnormalExit', result.session);
    });
  }
}

app.whenReady().then(() => {
  log.info('App starting...');

  // Initialize database (triggers migrations)
  getDb();

  // Initialize timer engine
  timerEngine = new TimerEngine();

  // Initialize overlay window manager (reads saved position from settings)
  overlayManager = new OverlayWindowManager();

  // Register IPC handlers (pass overlayManager for event forwarding)
  registerIpcHandlers(timerEngine, () => mainWindow, overlayManager);

  // Create window
  createWindow();

  // Create tray
  createTray();

  // Check for abnormal exits
  checkAbnormalExit();

  // Timer state change -> auto show/hide overlay
  timerEngine.on('stateChange', (data) => {
    if (data.state === 'running' && !overlayManager.isVisible) {
      overlayManager.show();
    } else if (data.state === 'idle') {
      // OverlayPage handles the 1s confirmation delay and then calls hide
      // We don't immediately hide here to allow the confirmation feedback
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      mainWindow?.show();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Don't quit — keep running in tray
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  // Clean up overlay window
  if (overlayManager) {
    overlayManager.destroy();
  }
  closeDb();
});

app.on('will-quit', () => {
  closeDb();
});
