import { app } from 'electron';
import { readFile, writeFile, rename, mkdir } from 'fs/promises';
import { join } from 'path';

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

function isValidConfig(obj: unknown): obj is Partial<AppConfig> {
  return typeof obj === 'object' && obj !== null;
}

function mergeWithDefaults(parsed: unknown): AppConfig {
  if (!isValidConfig(parsed)) return { ...DEFAULT_CONFIG };

  const out: AppConfig = structuredClone(DEFAULT_CONFIG);

  if (typeof parsed.hotkey === 'string') out.hotkey = parsed.hotkey;

  if (typeof parsed.position === 'object' && parsed.position !== null) {
    const p = parsed.position as Record<string, unknown>;
    if (typeof p.x === 'number') out.position.x = p.x;
    if (typeof p.y === 'number') out.position.y = p.y;
    if (typeof p.displayId === 'number') out.position.displayId = p.displayId;
  }

  if (typeof parsed.pet === 'object' && parsed.pet !== null) {
    const pet = parsed.pet as Record<string, unknown>;
    if (typeof pet.size === 'object' && pet.size !== null) {
      const size = pet.size as Record<string, unknown>;
      if (typeof size.width === 'number') out.pet.size.width = size.width;
      if (typeof size.height === 'number') out.pet.size.height = size.height;
    }
  }

  if (typeof parsed.toast === 'object' && parsed.toast !== null) {
    const toast = parsed.toast as Record<string, unknown>;
    if (typeof toast.defaultDurationMs === 'number') {
      out.toast.defaultDurationMs = toast.defaultDurationMs;
    }
  }

  return out;
}

function getConfigPath(): string {
  return join(app.getPath('userData'), 'config.json');
}

export async function loadConfig(): Promise<AppConfig> {
  const configPath = getConfigPath();
  try {
    const raw = await readFile(configPath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    return mergeWithDefaults(parsed);
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    if (err.code !== 'ENOENT') {
      console.warn('[config] failed to parse, backing up:', err);
      try {
        await rename(configPath, configPath + '.bak');
      } catch {
        // ignore
      }
    }
    return { ...DEFAULT_CONFIG };
  }
}

export async function writeConfig(cfg: AppConfig): Promise<void> {
  const configPath = getConfigPath();
  const tmp = configPath + '.tmp';
  await mkdir(app.getPath('userData'), { recursive: true });
  await writeFile(tmp, JSON.stringify(cfg, null, 2), 'utf8');
  await rename(tmp, configPath);
}

// 简易 flush（v1 没有 debounce 队列，直接写入即可）
export async function flush(): Promise<void> {
  // 当前实现下没有 pending 写；该函数预留给未来 debounce 队列
  return Promise.resolve();
}
