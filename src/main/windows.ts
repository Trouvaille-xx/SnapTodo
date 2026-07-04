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
