import { BrowserWindow, screen } from 'electron';

/**
 * 宠物窗口鼠标管理器
 * 实现：窗口默认忽略鼠标事件（点击穿透到桌面），
 * 但当鼠标悬停在窗口内时临时启用事件，支持拖拽。
 */
export function createPetInputManager(win: BrowserWindow): { destroy: () => void } {
  // 初始：事件穿透
  win.setIgnoreMouseEvents(true, { forward: true });

  let timer: ReturnType<typeof setInterval> | null = null;

  function poll(): void {
    if (win.isDestroyed()) {
      stop();
      return;
    }
    const cursor = screen.getCursorScreenPoint();
    const bounds = win.getBounds();
    const inside =
      cursor.x >= bounds.x &&
      cursor.x <= bounds.x + bounds.width &&
      cursor.y >= bounds.y &&
      cursor.y <= bounds.y + bounds.height;

    // 窗口内 → 开启鼠标事件；窗口外 → 穿透
    win.setIgnoreMouseEvents(!inside, { forward: true });
  }

  function start(): void {
    if (timer) return;
    timer = setInterval(poll, 150);
  }

  function stop(): void {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  // 窗口移动/改变大小时重新开始轮询
  win.on('show', start);
  win.on('focus', start);
  win.on('move', poll);   // 立即检查而不重新开始
  start();

  return {
    destroy: () => {
      stop();
      win.setIgnoreMouseEvents(false);
    },
  };
}
