import { app, BrowserWindow } from 'electron';
import { loadConfig, flush } from './config';
import { registerHotkey, unregisterAllHotkeys } from './hotkey';
import { registerIpc, flushPending } from './ipc';
import { resolvePosition, createPetWindow, createToastWindow } from './windows';

let mainWindow: BrowserWindow | null = null;
let isQuitting = false;

app.whenReady().then(async () => {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }

  app.on('second-instance', () => {});

  const cfg = await loadConfig();
  const position = resolvePosition(cfg);
  mainWindow = createPetWindow(cfg.pet.size, position);

  mainWindow.webContents.once('did-finish-load', () => {
    mainWindow?.webContents.send('pet:init', {
      x: position.x, y: position.y, layer: 'desktop-pet' as const,
    });
  });

  registerIpc();

  registerHotkey(cfg.hotkey, () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      createToastWindow(
        mainWindow.getBounds(),
        '（示例）助手提示语，3 秒后自动消失',
        cfg.toast.defaultDurationMs,
      );
    }
  });

  mainWindow.webContents.on('render-process-gone', () => {
    console.error('[main] pet renderer crashed');
  });
});

app.on('before-quit', async (e) => {
  if (!isQuitting) {
    e.preventDefault();
    isQuitting = true;
    await flush();
    await flushPending();
    unregisterAllHotkeys();
    app.quit();
  }
});

app.on('window-all-closed', () => {});

export { mainWindow };
