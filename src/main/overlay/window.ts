import { BrowserWindow, screen, app } from 'electron';
import path from 'path';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { DEFAULT_OVERLAY_CONFIG } from '../../shared/types';

export class OverlayWindowManager {
  private window: BrowserWindow | null = null;
  private settingsRepo: SettingsRepository;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private _isManuallyHidden: boolean = false;

  constructor() {
    this.settingsRepo = new SettingsRepository();
  }

  get isManuallyHidden(): boolean {
    return this._isManuallyHidden;
  }

  get isVisible(): boolean {
    return this.window !== null && !this.window.isDestroyed() && this.window.isVisible();
  }

  create(): BrowserWindow {
    if (this.window && !this.window.isDestroyed()) {
      return this.window;
    }

    const savedWidth = this.settingsRepo.getNumber('overlay_width', DEFAULT_OVERLAY_CONFIG.width);
    const savedHeight = this.settingsRepo.getNumber('overlay_height', DEFAULT_OVERLAY_CONFIG.height);
    const savedX = this.settingsRepo.getNumber('overlay_x', DEFAULT_OVERLAY_CONFIG.x);
    const savedY = this.settingsRepo.getNumber('overlay_y', DEFAULT_OVERLAY_CONFIG.y);

    let x = savedX;
    let y = savedY;

    // Default position: bottom-right corner with some margin
    if (x < 0 || y < 0) {
      const primaryDisplay = screen.getPrimaryDisplay();
      const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;
      x = screenWidth - savedWidth - 40;
      y = screenHeight - savedHeight - 60;
    }

    const isDev = !app.isPackaged;

    const preloadPath = isDev
      ? path.join(app.getAppPath(), 'dist', 'main', 'preload.js')
      : path.join(__dirname, '../preload.js');

    this.window = new BrowserWindow({
      width: savedWidth,
      height: savedHeight,
      x,
      y,
      minWidth: 200,
      minHeight: 100,
      maxWidth: 600,
      maxHeight: 400,
      frame: false,
      alwaysOnTop: true,
      resizable: true,
      skipTaskbar: true,
      show: false,
      backgroundColor: '#1e1e1e',
      webPreferences: {
        preload: preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    // Log renderer console messages to main process for debugging
    this.window.webContents.on('console-message', (_event, level, message) => {
      const prefix = level === 3 ? '[OVERLAY ERROR]' : '[OVERLAY LOG]';
      console.log(`${prefix} ${message}`);
    });

    // Log load failures
    this.window.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
      console.error(`[OVERLAY] Failed to load ${validatedURL}: ${errorCode} - ${errorDescription}`);
    });

    // Only show when content is ready
    this.window.once('ready-to-show', () => {
      console.log('[OVERLAY] Content ready, showing window');
    });

    // Load the app — use the same approach as the main window
    if (isDev) {
      // Load base URL first, then navigate to overlay route
      this.window.loadURL('http://localhost:5173/');
      this.window.webContents.once('did-finish-load', () => {
        console.log('[OVERLAY] Page loaded, navigating to #/overlay');
        this.window?.webContents.executeJavaScript(`
          window.location.hash = '#/overlay';
        `).catch((err) => console.error('[OVERLAY] Navigation error:', err));
      });
      // DevTools disabled for overlay to avoid clutter; use main window for debugging
    } else {
      this.window.loadFile(path.join(__dirname, '../../renderer/index.html'), {
        hash: '/overlay',
      });
    }

    // Prevent close — hide instead
    this.window.on('close', (event) => {
      event.preventDefault();
      this.hide();
    });

    // Save position and size on move/resize (debounced)
    this.window.on('move', () => this.scheduleSave());
    this.window.on('resize', () => this.scheduleSave());

    this._isManuallyHidden = false;
    return this.window;
  }

  show(): void {
    if (!this.window || this.window.isDestroyed()) {
      this.create();
    }
    this._isManuallyHidden = false;
    this.window?.show();
  }

  hide(): void {
    this.window?.hide();
  }

  toggle(): boolean {
    if (this.isVisible) {
      this.hide();
      if (this.window && !this.window.isDestroyed()) {
        this._isManuallyHidden = true;
      }
      return false;
    } else {
      this.show();
      return true;
    }
  }

  destroy(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.window && !this.window.isDestroyed()) {
      this.savePosition();
      this.window.removeAllListeners();
      this.window.destroy();
    }
    this.window = null;
  }

  /** Get the BrowserWindow instance (for IPC event forwarding) */
  getWindow(): BrowserWindow | null {
    if (this.window && !this.window.isDestroyed()) {
      return this.window;
    }
    return null;
  }

  private scheduleSave(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    this.saveTimer = setTimeout(() => this.savePosition(), 500);
  }

  private savePosition(): void {
    if (!this.window || this.window.isDestroyed()) return;

    const bounds = this.window.getBounds();
    this.settingsRepo.set('overlay_x', bounds.x);
    this.settingsRepo.set('overlay_y', bounds.y);
    this.settingsRepo.set('overlay_width', bounds.width);
    this.settingsRepo.set('overlay_height', bounds.height);
  }
}
