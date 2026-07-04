import { screen, BrowserWindow } from 'electron';
import { join } from 'path';
import { setLayerFloating } from './layer';
import type { AppConfig } from './config';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function defaultBottomRightOffset(): { x: number; y: number } {
  const primary = screen.getPrimaryDisplay();
  const { workArea } = primary;
  return {
    x: workArea.x + workArea.width - 64 - 32,
    y: workArea.y + workArea.height - 64 - 48,
  };
}

export function resolvePosition(cfg: AppConfig): { x: number; y: number } {
  if (cfg.position.displayId === -1) return defaultBottomRightOffset();

  const display = screen.getAllDisplays().find((d) => d.id === cfg.position.displayId);
  if (!display) return defaultBottomRightOffset();

  const { workArea } = display;
  const x = clamp(cfg.position.x, workArea.x + 16, workArea.x + workArea.width - 80);
  const y = clamp(cfg.position.y, workArea.y + 16, workArea.y + workArea.height - 80);
  return { x, y };
}

export function calculateToastPosition(
  petBounds: { x: number; y: number; width: number; height: number },
  toastSize: { width: number; height: number },
  workArea: { x: number; y: number; width: number; height: number },
): { x: number; y: number } {
  const gap = 8;

  // 纵向居中于 Pet
  const centerY = petBounds.y + (petBounds.height - toastSize.height) / 2;
  const clampedY = Math.max(workArea.y + 16, Math.min(centerY, workArea.y + workArea.height - toastSize.height - 16));

  // 优先右侧
  const rightX = petBounds.x + petBounds.width + gap;
  const fitsRight = rightX + toastSize.width <= workArea.x + workArea.width - 16;

  if (fitsRight) {
    return { x: rightX, y: clampedY };
  }

  // 其次左侧
  const leftX = petBounds.x - toastSize.width - gap;
  const fitsLeft = leftX >= workArea.x + 16;

  if (fitsLeft) {
    return { x: leftX, y: clampedY };
  }

  // 两侧都不行 → 放到下方
  const belowX = Math.max(workArea.x + 16, Math.min(petBounds.x, workArea.x + workArea.width - toastSize.width - 16));
  return { x: belowX, y: petBounds.y + petBounds.height + gap };
}

export function isPointInVisibleShape(
  localX: number,
  localY: number,
  cx = 16,
  cy = 16,
  r = 16,
): boolean {
  return (localX - cx) ** 2 + (localY - cy) ** 2 <= r * r;
}

export function createPetWindow(size: { width: number; height: number }, position: { x: number; y: number }): BrowserWindow {
  const win = new BrowserWindow({
    width: size.width,
    height: size.height,
    x: position.x,
    y: position.y,
    // 不使用 transparent 模式，避免 GPU 合成兼容问题导致内部不显示
    transparent: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    // 给窗口一个非透明背景色，作为 HTML 不渲染时的兜底
    backgroundColor: '#1a1a24',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, '../preload/preload.js'),
    },
  });

  // 不设 alwaysOnTop → 普通窗口，自然在其它应用窗口之下

  // 加载 pet 页面
  const petUrl = process.env.ELECTRON_RENDERER_URL
    ? `${process.env.ELECTRON_RENDERER_URL}/src/renderer/pet/pet.html`
    : '';
  console.log('[pet] URL:', petUrl || 'file://');

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(petUrl);
  } else {
    win.loadFile(join(__dirname, '../renderer/pet/pet.html'));
  }

  // 等页面加载完毕再显示，避免出现空白透明窗体
  win.once('ready-to-show', () => {
    console.log('[pet] ready to show');
    win.show();
  });

  // 兜底：5 秒后强制显示（避免 ready-to-show 异常时看不到）
  setTimeout(() => {
    if (!win.isDestroyed() && !win.isVisible()) {
      console.warn('[pet] force show after 5s timeout');
      win.show();
    }
  }, 5000);

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error('[pet] did-fail-load:', errorCode, errorDescription, 'URL:', validatedURL);
  });

  win.webContents.on('console-message', (_event, level, message) => {
    if (level >= 2) console.error('[pet-renderer]', message);
  });

  return win;
}

export function createToastWindow(
  anchorBounds: { x: number; y: number; width: number; height: number },
  message: string,
  durationMs: number,
): BrowserWindow {
  const toastWidth = Math.min(Math.max(message.length * 14 + 32, 80), 400);
  const toastSize = { width: toastWidth, height: 48 };

  // 使用 pet 所在显示器，而不是主显示器
  const display = screen.getDisplayMatching(anchorBounds);
  const workArea = display.workArea;
  const pos = calculateToastPosition(anchorBounds, toastSize, workArea);

  const win = new BrowserWindow({
    width: toastSize.width,
    height: toastSize.height,
    x: pos.x,
    y: pos.y,
    transparent: true,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, '../preload/preload.js'),
    },
  });

  setLayerFloating(win);

  // 加载 toast 页面
  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/src/renderer/toast/toast.html`);
  } else {
    win.loadFile(join(__dirname, '../renderer/toast/toast.html'));
  }

  win.once('ready-to-show', () => {
    win.show();
    win.webContents.send('toast:init', { message, dismissMs: durationMs, anchor: anchorBounds });
  });

  return win;
}

// ─── 截图黑罩窗口 ─────────────────────────────────
export function createOverlayWindow(
  bounds: { x: number; y: number; width: number; height: number },
  _scaleFactor: number,
): BrowserWindow {
  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    transparent: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    focusable: true,
    hasShadow: false,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, '../preload/preload.js'),
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true);

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/src/renderer/overlay/overlay.html`);
  } else {
    win.loadFile(join(__dirname, '../renderer/overlay/overlay.html'));
  }

  return win;
}

// ─── 设置窗口 ─────────────────────────────────────
export function createSettingsWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 520,
    height: 500,
    transparent: false,
    frame: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, '../preload/preload.js'),
    },
  });

  win.setAlwaysOnTop(true, 'floating');
  win.center();

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/src/renderer/settings/settings.html`);
  } else {
    win.loadFile(join(__dirname, '../renderer/settings/settings.html'));
  }

  win.once('ready-to-show', () => win.show());
  return win;
}

// ─── 看板窗口 ─────────────────────────────────────
export function createBoardWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 680,
    height: 560,
    transparent: false,
    frame: true,
    resizable: true,
    minimizable: true,
    maximizable: false,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, '../preload/preload.js'),
    },
  });

  win.setAlwaysOnTop(true, 'floating');
  win.center();

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/src/renderer/board/board.html`);
  } else {
    win.loadFile(join(__dirname, '../renderer/board/board.html'));
  }

  win.once('ready-to-show', () => win.show());
  return win;
}
