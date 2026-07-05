import { contextBridge, ipcRenderer } from 'electron';

interface PetInit {
  x: number;
  y: number;
  layer: 'desktop-pet' | 'floating';
}

interface ToastInit {
  message: string;
  dismissMs: number;
  anchor: { x: number; y: number };
}

interface SettingsData {
  baseUrl: string;
  model: string;
  apiKey: string;
  screenshotHotkey: string;
  wechatBot: { enabled: boolean; webhookUrl: string };
}

interface BoardFilter {
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  showArchived?: boolean;
}

interface CapturedItem {
  id: string;
  capturedAt: string;
  screenshotFile: string;
  asker: string;
  todoItems: { description: string }[];
  archived: boolean;
  archivedAt?: string;
}

// ─── petApi ─────────────────────────────────────
contextBridge.exposeInMainWorld('petApi', {
  onInit: (cb: (init: PetInit) => void) => {
    ipcRenderer.on('pet:init', (_event, init: PetInit) => cb(init));
  },
  savePosition: (x: number, y: number) => {
    ipcRenderer.send('pet:position-changed', { x, y });
  },
  moveWindow: (x: number, y: number) => {
    ipcRenderer.send('pet:move', { x, y });
  },
  logError: (msg: string) => {
    ipcRenderer.send('pet:log-error', msg);
  },
  openBoard: () => {
    ipcRenderer.send('app:open-board');
  },
  openSettings: () => {
    ipcRenderer.send('app:open-settings');
  },
});

// ─── toastApi ───────────────────────────────────
contextBridge.exposeInMainWorld('toastApi', {
  getInit: (): Promise<ToastInit> => {
    return new Promise((resolve) => {
      ipcRenderer.once('toast:init', (_event, init: ToastInit) => resolve(init));
    });
  },
});

// ─── overlayApi ─────────────────────────────────
contextBridge.exposeInMainWorld('overlayApi', {
  onScreenshotReady: (cb: (data: { dataUrl: string; scaleFactor: number }) => void) => {
    ipcRenderer.on('overlay:screenshot', (_event, data) => cb(data));
  },
  confirmSelection: (dataUrl: string) => {
    ipcRenderer.send('overlay:region', dataUrl);
  },
  cancelSelection: () => {
    ipcRenderer.send('overlay:cancel');
  },
});

// ─── settingsApi ────────────────────────────────
contextBridge.exposeInMainWorld('settingsApi', {
  load: (): Promise<SettingsData> => {
    return ipcRenderer.invoke('settings:load');
  },
  save: (data: SettingsData): Promise<void> => {
    return ipcRenderer.invoke('settings:save', data);
  },
});

// ─── boardApi ───────────────────────────────────
contextBridge.exposeInMainWorld('boardApi', {
  list: (filter?: BoardFilter): Promise<CapturedItem[]> => {
    return ipcRenderer.invoke('store:list', filter ?? {});
  },
  archive: (id: string): Promise<void> => {
    return ipcRenderer.invoke('store:archive', id);
  },
  unarchive: (id: string): Promise<void> => {
    return ipcRenderer.invoke('store:unarchive', id);
  },
  toggleTodo: (id: string, todoIndex: number, done: boolean): Promise<void> => {
    return ipcRenderer.invoke('store:toggle-todo', id, todoIndex, done);
  },
});

// ─── editApi ───────────────────────────────────
contextBridge.exposeInMainWorld('editApi', {
  onInit: (cb: (data: { asker: string; todoItems: { description: string }[]; screenshotUrl: string }) => void) => {
    ipcRenderer.on('edit:init', (_event, data) => cb(data));
  },
  save: (data: { asker: string; todoItems: { description: string }[] }) => {
    ipcRenderer.send('edit:save', data);
  },
  cancel: () => {
    ipcRenderer.send('edit:cancel');
  },
});
