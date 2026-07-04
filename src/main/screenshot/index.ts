import { BrowserWindow, screen, desktopCapturer, ipcMain, app } from 'electron';
import { join } from 'path';
import { writeFile, mkdir } from 'fs/promises';
import { loadConfig } from '../config';
import type { DataStore } from '../store';
import { analyzeImage } from '../llm';
import { createOverlayWindow, createToastWindow } from '../windows';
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
  async function handleRegion(croppedBase64: string): Promise<void> {
    try {
      // 显示宠物
      if (!petWindow.isDestroyed()) {
        petWindow.show();
      }

      showToast('捕获到信息，正在分析...', 5000);

      // 生成 ID
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const cfg = await loadConfig();
      const result = await analyzeImage(croppedBase64, cfg.model);

      // 保存截图到 userData/screenshots/
      const userData = join(app.getPath('userData'), 'screenshots');
      await mkdir(userData, { recursive: true });

      // dataURL 格式: data:image/png;base64,xxxxx
      const base64Data = croppedBase64.includes('base64,')
        ? croppedBase64.split('base64,')[1]
        : croppedBase64;
      const filename = `${id}.png`;
      const filePath = join(userData, filename);
      const buffer = Buffer.from(base64Data, 'base64');
      await writeFile(filePath, buffer);

      const item: CapturedItem = {
        id,
        capturedAt: new Date().toISOString(),
        screenshotFile: filename,
        asker: result.asker,
        todoItems: result.todoItems,
        archived: false,
      };

      if (result.asker === '未知' && result.todoItems.length === 0) {
        store.add(item);
        showToast('分析失败，请确认模型支持图片输入（如 gpt-4o / claude-3.5-sonnet）', 5000);
      } else {
        store.add(item);
        const count = result.todoItems.length;
        showToast(`已落库，提取到 ${count} 条待办`, 3000);
      }
    } catch (err) {
      console.error('[screenshot] handle region error:', err);
      showToast('分析失败，请检查模型配置', 4000);
    }
  }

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
      console.log('[screenshot] display=', display.id, display.bounds);
      const { x, y, width, height } = display.bounds;
      const scaleFactor = display.scaleFactor;

      // 截屏 — thumbnail 用屏幕原生分辨率避免糊
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: {
          width: Math.round(width * scaleFactor),
          height: Math.round(height * scaleFactor),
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

      const screenshotDataUrl = source.thumbnail.toDataURL();

      // 创建黑罩窗口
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
