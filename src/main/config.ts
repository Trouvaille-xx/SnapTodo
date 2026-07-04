export interface AppConfig {
  version: 1;
  position: { x: number; y: number; displayId: number };
  hotkey: string;
  pet: { size: { width: number; height: number } };
  toast: { defaultDurationMs: number };
}

export const DEFAULT_CONFIG: AppConfig = {
  version: 1,
  position: { x: -1, y: -1, displayId: -1 },
  hotkey: 'F1',
  pet: { size: { width: 64, height: 64 } },
  toast: { defaultDurationMs: 3000 },
};
