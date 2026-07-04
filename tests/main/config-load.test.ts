import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { tmpdir } from 'os';
import { join } from 'path';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';

// 必须先 mock electron 的 app.getPath，让 config 用临时目录
// 用 vi.hoisted 拿到一个共享状态对象，mock 工厂里用它来 memo 化目录
// 这样一次测试内多次调用 app.getPath('userData') 都会得到同一个目录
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

import { loadConfig, DEFAULT_CONFIG } from '../../src/main/config';

describe('loadConfig', () => {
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

  it('文件不存在时返回 DEFAULT_CONFIG', async () => {
    // 清空 userData
    const { app } = await import('electron');
    const dir = app.getPath('userData');
    rmSync(dir, { recursive: true, force: true });
    require('fs').mkdirSync(dir, { recursive: true });

    const cfg = await loadConfig();
    expect(cfg).toEqual(DEFAULT_CONFIG);
  });

  it('部分字段缺失时合并默认值', async () => {
    const { app } = await import('electron');
    const dir = app.getPath('userData');
    rmSync(dir, { recursive: true, force: true });
    require('fs').mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'config.json'), JSON.stringify({ hotkey: 'F2' }));

    const cfg = await loadConfig();
    expect(cfg.hotkey).toBe('F2');
    expect(cfg.pet.size).toEqual(DEFAULT_CONFIG.pet.size);
    expect(cfg.toast.defaultDurationMs).toBe(DEFAULT_CONFIG.toast.defaultDurationMs);
  });

  it('字段类型错误时丢弃该字段并使用默认值', async () => {
    const { app } = await import('electron');
    const dir = app.getPath('userData');
    rmSync(dir, { recursive: true, force: true });
    require('fs').mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'config.json'), JSON.stringify({ hotkey: 123 }));

    const cfg = await loadConfig();
    expect(cfg.hotkey).toBe(DEFAULT_CONFIG.hotkey);
  });

  it('损坏的 JSON 被备份为 .bak 并返回默认值', async () => {
    const { app } = await import('electron');
    const dir = app.getPath('userData');
    rmSync(dir, { recursive: true, force: true });
    require('fs').mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'config.json'), 'this is not json');

    const cfg = await loadConfig();
    expect(cfg).toEqual(DEFAULT_CONFIG);
    expect(require('fs').existsSync(join(dir, 'config.json.bak'))).toBe(true);
  });
});
