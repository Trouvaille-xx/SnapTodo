import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { tmpdir } from 'os';
import { join } from 'path';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'fs';

// 复用 Task 3 的约定：用 vi.hoisted 共享 ref 让一次测试内多次 app.getPath 拿到同一目录
const refs = vi.hoisted(() => ({ dir: null as string | null }));

vi.mock('electron', () => ({
  app: {
    getPath: () => {
      if (!refs.dir) {
        refs.dir = mkdtempSync(join(tmpdir(), 'fuchuang-test-'));
      }
      return refs.dir;
    },
  },
}));

import { writeConfig, loadConfig, DEFAULT_CONFIG } from '../../src/main/config';

describe('writeConfig', () => {
  beforeEach(() => {
    refs.dir = null;
    vi.resetModules();
  });

  afterEach(() => {
    if (refs.dir) {
      rmSync(refs.dir, { recursive: true, force: true });
      refs.dir = null;
    }
  });

  it('写入后能被 loadConfig 读回', async () => {
    const cfg = { ...DEFAULT_CONFIG, hotkey: 'F2' };
    await writeConfig(cfg);

    const loaded = await loadConfig();
    expect(loaded.hotkey).toBe('F2');
  });

  it('写入是原子的（不存在 .tmp 残留）', async () => {
    const cfg = { ...DEFAULT_CONFIG, hotkey: 'F3' };
    await writeConfig(cfg);

    const { app } = await import('electron');
    const dir = app.getPath('userData');
    expect(existsSync(join(dir, 'config.json.tmp'))).toBe(false);
    expect(existsSync(join(dir, 'config.json'))).toBe(true);
  });

  it('生成的 JSON 可读', async () => {
    const cfg = { ...DEFAULT_CONFIG, hotkey: 'F4' };
    await writeConfig(cfg);

    const { app } = await import('electron');
    const dir = app.getPath('userData');
    const raw = readFileSync(join(dir, 'config.json'), 'utf8');
    expect(JSON.parse(raw).hotkey).toBe('F4');
  });
});
