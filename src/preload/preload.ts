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
});

contextBridge.exposeInMainWorld('toastApi', {
  getInit: (): Promise<ToastInit> => {
    return new Promise((resolve) => {
      ipcRenderer.once('toast:init', (_event, init: ToastInit) => resolve(init));
    });
  },
});
