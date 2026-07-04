/// <reference types="vite/client" />

interface PetApi {
  onInit(cb: (init: { x: number; y: number; layer: string }) => void): void;
  savePosition(x: number, y: number): void;
  moveWindow(x: number, y: number): void;
}

declare global {
  interface Window {
    petApi: PetApi;
  }
}

function isPointInCircle(localX: number, localY: number, cx: number, cy: number, r: number): boolean {
  return (localX - cx) ** 2 + (localY - cy) ** 2 <= r * r;
}

let isDragging = false;
let dragOffset = { x: 0, y: 0 };
let lastPosition = { x: 0, y: 0 };

const stage = document.getElementById('petStage')!;

stage.addEventListener('mousedown', (e: MouseEvent) => {
  const rect = stage.getBoundingClientRect();
  const localX = e.clientX - rect.left;
  const localY = e.clientY - rect.top;
  if (!isPointInCircle(localX, localY, 16, 16, 16)) return;

  isDragging = true;
  dragOffset = { x: e.screenX - rect.left, y: e.screenY - rect.top };
  e.preventDefault();
});

document.addEventListener('mousemove', (e: MouseEvent) => {
  if (!isDragging) return;
  lastPosition = { x: e.screenX - dragOffset.x, y: e.screenY - dragOffset.y };
  window.petApi.moveWindow(lastPosition.x, lastPosition.y);
});

document.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  window.petApi.savePosition(lastPosition.x, lastPosition.y);
});

window.petApi.onInit((init) => {
  lastPosition = { x: init.x, y: init.y };
  console.log('[pet] initialized at', init.x, init.y);
});
