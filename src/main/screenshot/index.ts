import { BrowserWindow, screen, desktopCapturer, ipcMain, app } from 'electron';
import { join } from 'path';
import { writeFile, mkdir } from 'fs/promises';
import { loadConfig } from '../config';
import type { DataStore } from '../store';
import { analyzeImage } from '../llm';
import { createOverlayWindow, createToastWindow, createEditWindow } from '../windows';
import type { CapturedItem } from '../../shared/types';

export interface ScreenshotManager {
  startCapture(): Promise<void>;
}

/**
 * 创建截图管理器
 * 负责：截屏 → 黑罩 → 选区域 → 确认 → 保存 → LLM → 落库
 */
export function createScreenshotManager(
  petWindow: BrowserWindow,
  store: DataStore,
): ScreenshotManager {
  let overlayWindow: BrowserWindow | null = null;

  // ── 显示 Toast ──────────────────────────────────
  function showToast(message: string, durationMs = 3000): void {
    try {
      createToastWindow(petWindow.getBounds(), message, durationMs);
    } catch (err) {
      console.error('[screenshot] toast error:', err);
    }
  }

  // ── IPC Handler：接收黑罩窗口的截图区域 ────────────
  ipcMain.on('overlay:region', async (event, croppedBase64: string) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && win === overlayWindow) {
      overlayWindow = null;
      win.close();
      await handleRegion(croppedBase64);
    }
  });

  ipcMain.on('overlay:cancel', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && win === overlayWindow) {
      overlayWindow = null;
      win.close();
      handleCancel();
    }
  });

  // ── 处理选区确认 ──────────────────────────────────
  // 暂存待编辑的数据
  let pendingItem: { id: string; filename: string; captureTime: string } | null = null;
  let editWindow: BrowserWindow | null = null;

  async function handleRegion(croppedBase64: string): Promise<void> {
    try {
      if (!petWindow.isDestroyed()) petWindow.show();
      showToast('捕获到信息，正在分析...', 5000);

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const cfg = await loadConfig();
      const result = await analyzeImage(croppedBase64, cfg.model);

      // 保存截图
      const userData = join(app.getPath('userData'), 'screenshots');
      await mkdir(userData, { recursive: true });
      const base64Data = croppedBase64.includes('base64,')
        ? croppedBase64.split('base64,')[1]
        : croppedBase64;
      const filename = `${id}.png`;
      await writeFile(join(userData, filename), Buffer.from(base64Data, 'base64'));

      // 暂存，等编辑窗口确认后再落库
      pendingItem = { id, filename, captureTime: new Date().toISOString() };

      // 打开编辑确认窗口
      editWindow = createEditWindow();
      editWindow.once('ready-to-show', () => {
        editWindow?.webContents.send('edit:init', {
          asker: result.asker === '未知' ? '' : result.asker,
          todoItems: result.todoItems.length ? result.todoItems : [{ description: '' }],
          screenshotUrl: `fuchuang://screenshots/${filename}`,
        });
        editWindow?.show();
      });

      editWindow.on('closed', () => {
        editWindow = null;
        pendingItem = null;
      });
    } catch (err) {
      console.error('[screenshot] handle region error:', err);
      showToast('分析失败，请检查模型配置', 4000);
    }
  }

  // ── 编辑窗口：保存 ──
  ipcMain.on('edit:save', (_event, data: { asker: string; todoItems: { description: string }[] }) => {
    if (!pendingItem) return;
    const item: CapturedItem = {
      id: pendingItem.id,
      capturedAt: pendingItem.captureTime,
      screenshotFile: pendingItem.filename,
      asker: data.asker || '未知',
      todoItems: data.todoItems,
      archived: false,
    };
    store.add(item);
    showToast(`已保存，提取到 ${item.todoItems.length} 条待办`, 3000);
    if (editWindow && !editWindow.isDestroyed()) editWindow.close();
    pendingItem = null;
  });

  // ── 编辑窗口：取消 ──
  ipcMain.on('edit:cancel', () => {
    pendingItem = null;
    if (editWindow && !editWindow.isDestroyed()) editWindow.close();
  });

  // ── 处理取消 ──────────────────────────────────────
  function handleCancel(): void {
    try {
      if (!petWindow.isDestroyed()) {
        petWindow.show();
      }
    } catch { /* ignore */ }
  }

  // ── 开始截图 ──────────────────────────────────────
  async function startCapture(): Promise<void> {
    try {
      // 已有黑罩窗口则不重复打开
      if (overlayWindow && !overlayWindow.isDestroyed()) {
        overlayWindow.focus();
        return;
      }

      // 隐藏宠物，避免截到自己
      if (!petWindow.isDestroyed()) {
        petWindow.hide();
      }

      // 获取鼠标所在显示器
      const cp = screen.getCursorScreenPoint();
      // getDisplayMatching 需要 Rectangle（x, y, width, height），不是 Point
      const display = screen.getDisplayMatching(
        { x: Math.round(cp.x), y: Math.round(cp.y), width: 1, height: 1 }
      );
      console.log('[screenshot] display=', display.id, 'bounds=', display.bounds, 'workArea=', display.workArea);
      const { x, y, width, height } = display.workArea;
      const scaleFactor = display.scaleFactor;

      // 截屏 — 用完整 display.bounds 尺寸捕获，再裁剪到 workArea
      // 这样 desktopCapturer 能正常工作（有些平台对 thumbnailSize 有限制），
      // 同时 overlay 只显示可视区域，不会延伸到任务栏后面造成"双任务栏"视觉
      const { width: boundsWidth, height: boundsHeight } = display.bounds;
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: {
          width: Math.round(boundsWidth * scaleFactor),
          height: Math.round(boundsHeight * scaleFactor),
        },
      });

      // 找到对应显示器的截图
      const source = sources.find((s) => {
        // macOS 下 s.name 可能是 "Display 1" 等；Windows 下用 display_id 匹配
        return s.display_id === String(display.id) || s.name.includes(String(display.id));
      }) || sources[0];

      if (!source) {
        throw new Error('no screen source found');
      }

      // 把捕获的截图裁剪到 workArea 区域，去掉任务栏等被遮挡的部分
      const offsetX = Math.max(0, display.workArea.x - display.bounds.x);
      const offsetY = Math.max(0, display.workArea.y - display.bounds.y);
      const croppedImage = source.thumbnail.crop({
        x: Math.round(offsetX * scaleFactor),
        y: Math.round(offsetY * scaleFactor),
        width: Math.round(display.workArea.width * scaleFactor),
        height: Math.round(display.workArea.height * scaleFactor),
      });
      const screenshotDataUrl = croppedImage.toDataURL();
      const imgSize = croppedImage.getSize();
      console.log('[screenshot] cropped image size:', imgSize.width, 'x', imgSize.height,
        'overlay window:', width, 'x', height);

      // 创建黑罩窗口 — 用 workArea 尺寸，窗口不会延伸到任务栏后面
      overlayWindow = createOverlayWindow({ x, y, width, height }, scaleFactor);

      overlayWindow.once('ready-to-show', () => {
        overlayWindow?.webContents.send('overlay:screenshot', {
          dataUrl: screenshotDataUrl,
          scaleFactor,
        });
        overlayWindow?.show();
      });

      overlayWindow.on('closed', () => {
        overlayWindow = null;
      });
    } catch (err) {
      console.error('[screenshot] startCapture error:', err);
      handleCancel();
    }
  }

  return { startCapture };
}
