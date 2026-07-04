import { screen } from 'electron';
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
