/// <reference types="vite/client" />

interface PetApi {
  onInit(cb: (init: { x: number; y: number; layer: string }) => void): void;
  savePosition(x: number, y: number): void;
  moveWindow(x: number, y: number): void;
  logError(msg: string): void;
}

declare global {
  interface Window {
    petApi: PetApi;
  }
}

function main() {
  let isDragging = false;
  let dragStart = { winX: 0, winY: 0, mouseX: 0, mouseY: 0 };
  let lastScreenPos = { x: 0, y: 0 };
  let rafId: number | null = null;

  const stage = document.getElementById('petStage');
  if (!stage) {
    window.petApi.logError('petStage not found');
    return;
  }

  stage.addEventListener('mousedown', (e: MouseEvent) => {
    isDragging = true;
    dragStart = {
      winX: lastScreenPos.x,
      winY: lastScreenPos.y,
      mouseX: e.screenX,
      mouseY: e.screenY,
    };
    stage.classList.add('pressed');
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e: MouseEvent) => {
    if (!isDragging) return;
    const dx = e.screenX - dragStart.mouseX;
    const dy = e.screenY - dragStart.mouseY;
    lastScreenPos = { x: dragStart.winX + dx, y: dragStart.winY + dy };
    if (!rafId) {
      rafId = requestAnimationFrame(() => {
        rafId = null;
        window.petApi.moveWindow(lastScreenPos.x, lastScreenPos.y);
      });
    }
  });

  document.addEventListener('mouseup', () => {
    if (stage) stage.classList.remove('pressed');
    if (!isDragging) return;
    isDragging = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    window.petApi.savePosition(lastScreenPos.x, lastScreenPos.y);
  });

  try {
    window.petApi.onInit((init) => {
      lastScreenPos = { x: init.x, y: init.y };
    });
  } catch (err) {
    window.petApi.logError('onInit error: ' + String(err));
  }
}

try { main(); } catch (err) {
  try { window.petApi.logError('fatal: ' + String(err)); } catch {}
}
