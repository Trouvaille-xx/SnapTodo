import { app, BrowserWindow, Menu, Tray, nativeImage } from 'electron';
import { createBoardWindow } from './windows';

let tray: Tray | null = null;
let boardWindow: BrowserWindow | null = null;

/**
 * 创建系统托盘
 */
export function createTray(): void {
  const icon = createTrayIcon(16);
  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Snap to do',
      click: () => openBoard(),
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setToolTip('Snap to do');
  tray.setContextMenu(contextMenu);

  // 双击打开看板
  tray.on('double-click', () => openBoard());
}

function openBoard(): void {
  if (boardWindow && !boardWindow.isDestroyed()) {
    boardWindow.focus();
    return;
  }
  boardWindow = createBoardWindow();
  boardWindow.on('closed', () => {
    boardWindow = null;
  });
}

/**
 * SVG 生成 tray 图标 — 蓝色圆 + 白色 ✓
 * 用 SVG data URL 替代手写 PNG 编码
 */
function createTrayIcon(size: number): Electron.NativeImage {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
    <circle cx="${size/2}" cy="${size/2}" r="${size/2}" fill="#4A90E2"/>
    <path d="M${size*0.3} ${size*0.52}l${size*0.14} ${size*0.14} ${size*0.3} -${size*0.3}" stroke="white" stroke-width="${size*0.08}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  const dataUrl = 'data:image/svg+xml,' + encodeURIComponent(svg);
  return nativeImage.createFromDataURL(dataUrl);
}
