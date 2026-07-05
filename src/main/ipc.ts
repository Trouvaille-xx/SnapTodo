import { ipcMain, BrowserWindow } from 'electron';
import { loadConfig, writeConfig } from './config';
import type { DataStore } from './store';

export function registerIpc(): void {
  let pendingPosition: { x: number; y: number } | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | null = null;

  ipcMain.on('pet:move', (event, pos: { x: number; y: number }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) {
      win.setPosition(pos.x, pos.y);
    }
  });

  ipcMain.on('pet:position-changed', async (_event, pos: { x: number; y: number }) => {
    pendingPosition = pos;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      if (!pendingPosition) return;
      try {
        const cfg = await loadConfig();
        cfg.position.x = pendingPosition.x;
        cfg.position.y = pendingPosition.y;
        if (cfg.position.displayId === -1) cfg.position.displayId = 1;
        await writeConfig(cfg);
      } catch (err) {
        console.error('[ipc] failed to save position:', err);
      }
      pendingPosition = null;
    }, 500);
  });
}

export function flushPending(): Promise<void> {
  return Promise.resolve();
}

/**
 * 注册设置页面 IPC handler
 */
export function registerSettingsIpc(): void {
  ipcMain.handle('settings:load', async () => {
    const cfg = await loadConfig();
    return {
      baseUrl: cfg.model.baseUrl,
      model: cfg.model.model,
      apiKey: cfg.model.apiKey,
      screenshotHotkey: cfg.screenshot.hotkey,
      wechatBot: cfg.wechatBot,
    };
  });

  ipcMain.handle('settings:save', async (_event, data: {
    baseUrl: string;
    model: string;
    apiKey: string;
    screenshotHotkey: string;
    wechatBot: { enabled: boolean; webhookUrl: string };
  }) => {
    try {
      const cfg = await loadConfig();
      cfg.model.baseUrl = data.baseUrl;
      cfg.model.model = data.model;
      cfg.model.apiKey = data.apiKey;
      cfg.screenshot.hotkey = data.screenshotHotkey;
      if (data.wechatBot) {
        cfg.wechatBot.enabled = !!data.wechatBot.enabled;
        cfg.wechatBot.webhookUrl = data.wechatBot.webhookUrl || '';
      }
      await writeConfig(cfg);
      return true;
    } catch (err) {
      console.error('[ipc] settings save error:', err);
      throw err;
    }
  });
}

/**
 * 注册看板页面 IPC handler
 */
export function registerStoreIpc(store: DataStore): void {
  ipcMain.handle('store:list', (_event, filter) => {
    return store.list(filter);
  });

  ipcMain.handle('store:archive', (_event, id: string) => {
    store.archive(id);
  });

  ipcMain.handle('store:unarchive', (_event, id: string) => {
    store.unarchive(id);
  });

  ipcMain.handle('store:toggle-todo', (_event, id: string, todoIndex: number, done: boolean) => {
    store.toggleTodo(id, todoIndex, done);
  });
}
