import { app, BrowserWindow, ipcMain, globalShortcut } from 'electron';
import { loadConfig, flush } from './config';
import { registerHotkey, unregisterAllHotkeys } from './hotkey';
import { registerIpc, flushPending, registerSettingsIpc, registerStoreIpc } from './ipc';
import { resolvePosition, createPetWindow, createToastWindow, createBoardWindow, createSettingsWindow } from './windows';
import { createDataStore } from './store';
import { createScreenshotManager } from './screenshot';
import { createTray } from './tray';
import { createPetInputManager } from './pet-input';

let mainWindow: BrowserWindow | null = null;
let isQuitting = false;
let petInputDestroy: (() => void) | null = null;

console.log('[boot] starting...');
app.whenReady().then(async () => {
  console.log('[boot] app ready');
  try {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }

  app.on('second-instance', () => {});

  const cfg = await loadConfig();
  const position = resolvePosition(cfg);
  mainWindow = createPetWindow(cfg.pet.size, position);

  // ── 宠物鼠标管理（点击穿透 + 悬停检测） ──
  const petInput = createPetInputManager(mainWindow);
  petInputDestroy = () => { try { petInput.destroy(); } catch {} };

  // ── 数据存储 ──
  const store = createDataStore();

  // ── 截图管理器 ──
  const screenshotManager = createScreenshotManager(mainWindow, store);

  // Log renderer errors
  mainWindow.webContents.on('console-message', (_e, level, msg) => {
    if (level >= 2) console.error('[renderer]', msg);
  });

  mainWindow.webContents.once('did-finish-load', () => {
    mainWindow?.webContents.send('pet:init', {
      x: position.x, y: position.y, layer: 'desktop-pet' as const,
    });
  });

  // ── IPC ──
  registerIpc();
  registerSettingsIpc();
  registerStoreIpc(store);

  // ── 应用内打开看板/设置 ──
  ipcMain.on('app:open-board', () => {
    createBoardWindow();
  });

  ipcMain.on('app:open-settings', () => {
    createSettingsWindow();
  });

  // Log renderer errors via IPC
  ipcMain.on('pet:log-error', (_event, msg) => {
    console.error('[renderer-err]', msg);
  });

  // ── 热键：原有的 F1 触发示例 toast ──
  registerHotkey(cfg.hotkey, () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      createToastWindow(
        mainWindow.getBounds(),
        '（示例）助手提示语，3 秒后自动消失',
        cfg.toast.defaultDurationMs,
      );
    }
  });

  // ── 热键：截图 ──
  registerHotkey(cfg.screenshot.hotkey, () => {
    screenshotManager.startCapture();
  });

  // ── 系统托盘 ──
  createTray();

  mainWindow.webContents.on('render-process-gone', () => {
    console.error('[main] pet renderer crashed');
  });
  } catch (err) {
    console.error('[boot] fatal error:', err);
    app.quit();
  }
});

app.on('before-quit', async (e) => {
  if (!isQuitting) {
    e.preventDefault();
    isQuitting = true;
    if (petInputDestroy) petInputDestroy();
    await flush();
    await flushPending();
    unregisterAllHotkeys();
    app.quit();
  }
});

app.on('window-all-closed', () => {});

export { mainWindow };
