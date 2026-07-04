/// <reference types="vite/client" />

interface OverlayApi {
  onScreenshotReady(cb: (data: { dataUrl: string; scaleFactor: number }) => void): void;
  confirmSelection(dataUrl: string): void;
  cancelSelection(): void;
}

declare global {
  interface Window {
    overlayApi: OverlayApi;
  }
}

(async () => {
  // ── 等待主进程传截图数据 ──────────────────────────
  const init = await new Promise<{ dataUrl: string; scaleFactor: number }>((resolve) => {
    window.overlayApi.onScreenshotReady(resolve);
  });

  const screenshotImg = document.getElementById('screenshot') as HTMLImageElement;
  const selectionEl = document.getElementById('selection') as HTMLDivElement;
  const toolbar = document.getElementById('toolbar') as HTMLDivElement;
  const btnConfirm = document.getElementById('btnConfirm') as HTMLButtonElement;
  const btnCancel = document.getElementById('btnCancel') as HTMLButtonElement;

  screenshotImg.src = init.dataUrl;

  let isSelecting = false;
  let hasSelection = false;
  let startX = 0;
  let startY = 0;
  let currentX = 0;
  let currentY = 0;

  // ── 鼠标事件 ──────────────────────────────────────
  document.addEventListener('mousedown', (e) => {
    // 忽略工具栏按钮上的点击
    if (toolbar.classList.contains('visible')) {
      const rect = toolbar.getBoundingClientRect();
      if (
        e.clientX >= rect.left && e.clientX <= rect.right &&
        e.clientY >= rect.top && e.clientY <= rect.bottom
      ) {
        return;
      }
    }

    isSelecting = true;
    hasSelection = false;
    toolbar.classList.remove('visible');
    startX = e.clientX;
    startY = e.clientY;
    currentX = startX;
    currentY = startY;
    selectionEl.classList.add('active');
    updateSelection();
  });

  document.addEventListener('mousemove', (e) => {
    if (!isSelecting) return;
    currentX = e.clientX;
    currentY = e.clientY;
    updateSelection();
  });

  document.addEventListener('mouseup', () => {
    if (!isSelecting) return;
    isSelecting = false;
    hasSelection = true;

    // 选区太小当作点击忽略
    const sel = getSelectionRect();
    if (sel.w < 5 || sel.h < 5) {
      selectionEl.classList.remove('active');
      hasSelection = false;
      return;
    }

    // 显示确认/取消按钮
    showToolbar();
  });

  // ── 键盘事件 ──────────────────────────────────────
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      window.overlayApi.cancelSelection();
    }
    if (e.key === 'Enter' && hasSelection) {
      doConfirm();
    }
  });

  // ── 按钮事件 ──────────────────────────────────────
  btnConfirm.addEventListener('click', doConfirm);
  btnCancel.addEventListener('click', () => {
    window.overlayApi.cancelSelection();
  });

  // ── 工具函数 ──────────────────────────────────────
  function getSelectionRect(): { x: number; y: number; w: number; h: number } {
    const x = Math.min(startX, currentX);
    const y = Math.min(startY, currentY);
    const w = Math.abs(currentX - startX);
    const h = Math.abs(currentY - startY);
    return { x, y, w, h };
  }

  function updateSelection(): void {
    const r = getSelectionRect();
    selectionEl.style.left = r.x + 'px';
    selectionEl.style.top = r.y + 'px';
    selectionEl.style.width = r.w + 'px';
    selectionEl.style.height = r.h + 'px';
  }

  function showToolbar(): void {
    const r = getSelectionRect();
    const btn = 80; // 估算按钮区域宽度
    const toolbarX = r.x + (r.w - btn) / 2;
    const toolbarY = r.y + r.h + 12;

    toolbar.style.left = Math.max(8, toolbarX) + 'px';
    toolbar.style.top = toolbarY + 'px';
    toolbar.classList.add('visible');
  }

  function doConfirm(): void {
    if (!hasSelection) return;
    const r = getSelectionRect();
    const scale = init.scaleFactor;

    // Canvas 裁剪（考虑 DPI 缩放）
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(r.w * scale);
    canvas.height = Math.floor(r.h * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(
      screenshotImg,
      r.x * scale, r.y * scale, r.w * scale, r.h * scale,
      0, 0, canvas.width, canvas.height,
    );
    const dataUrl = canvas.toDataURL('image/png');
    window.overlayApi.confirmSelection(dataUrl);
  }
})();
