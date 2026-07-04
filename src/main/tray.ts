import { app, BrowserWindow, Menu, Tray, nativeImage } from 'electron';
import { createSettingsWindow, createBoardWindow } from './windows';
import { deflateSync } from 'zlib';

let tray: Tray | null = null;
let settingsWindow: BrowserWindow | null = null;
let boardWindow: BrowserWindow | null = null;

/**
 * 创建系统托盘
 */
export function createTray(): void {
  const icon = createTrayIcon(16);
  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '📋 看板',
      click: () => openBoard(),
    },
    {
      label: '⚙️ 设置',
      click: () => openSettings(),
    },
    { type: 'separator' },
    {
      label: '🚪 退出',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setToolTip('桌面助手');
  tray.setContextMenu(contextMenu);

  // 双击打开看板
  tray.on('double-click', () => openBoard());
}

function openSettings(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return;
  }
  settingsWindow = createSettingsWindow();
  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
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
 * 程序化生成 16x16 蓝色圆形 PNG tray 图标
 */
function createTrayIcon(size: number): Electron.NativeImage {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 0.5;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= r) {
        rgba[i] = 0x4A;     // R
        rgba[i + 1] = 0x90; // G
        rgba[i + 2] = 0xE2; // B
        rgba[i + 3] = 0xFF; // A
      } else {
        rgba[i + 3] = 0; // transparent
      }
    }
  }

  const pngBuffer = encodePng(size, size, rgba);
  return nativeImage.createFromBuffer(pngBuffer);
}

/**
 * 将 RGBA 像素数据编码为 PNG 格式
 */
function encodePng(width: number, height: number, rgba: Buffer): Buffer {
  // ── 构造原始行数据（filter byte + 像素） ─────────
  const rawRowSize = 1 + width * 4;
  const rawData = Buffer.alloc(height * rawRowSize);

  for (let y = 0; y < height; y++) {
    rawData[y * rawRowSize] = 0; // filter: None
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      const dst = y * rawRowSize + 1 + x * 4;
      rawData[dst] = rgba[src];       // R→R
      rawData[dst + 1] = rgba[src + 1]; // G→G
      rawData[dst + 2] = rgba[src + 2]; // B→B
      rawData[dst + 3] = rgba[src + 3]; // A→A
    }
  }

  // ── zlib 压缩 ────────────────────────────────
  const compressed = deflateSync(rawData, { level: 1 });

  // ── 构建 PNG 文件 ────────────────────────────
  const chunks: Buffer[] = [];

  // PNG 签名
  chunks.push(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  // IHDR 块
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  chunks.push(makeChunk('IHDR', ihdr));

  // IDAT 块
  chunks.push(makeChunk('IDAT', compressed));

  // IEND 块
  chunks.push(makeChunk('IEND', Buffer.alloc(0)));

  return Buffer.concat(chunks);
}

function makeChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);

  const typeB = Buffer.from(type, 'ascii');
  const crcData = Buffer.concat([typeB, data]);

  // CRC32
  const crc = crc32(crcData);
  const crcB = Buffer.alloc(4);
  crcB.writeUInt32BE(crc, 0);

  return Buffer.concat([len, typeB, data, crcB]);
}

function crc32(data: Buffer): number {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
