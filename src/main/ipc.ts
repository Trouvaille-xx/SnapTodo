import { ipcMain, BrowserWindow } from 'electron';
import { loadConfig, writeConfig } from './config';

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

export async function flushPending(): Promise<void> {
  // v1: 无 pending 写，预留给未来 debounce 队列
}
