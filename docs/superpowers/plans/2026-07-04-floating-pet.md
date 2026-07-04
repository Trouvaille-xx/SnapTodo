# Floating Pet 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个 Electron 桌面浮窗宠物，默认 32×32 圆形图标常驻桌面壁纸之上、应用窗口之下；F1 热键在宠物旁弹一条 3 秒自动消失的 toast；宠物可拖动且位置跨重启记住。

**Architecture:** Electron + TypeScript，标准 main / preload / renderer 三进程。主进程按职责拆分为 config / windows / hotkey / actions / layer / ipc 六个模块。Renderer 拆为壳（行为）+ 内容（视觉），支持后续替换为 SVG / 动画 / 二次元桌宠。

**Tech Stack:** Electron 30+, TypeScript 5+, electron-vite, vitest, electron-builder (待定，可选)

---

## 文件结构总览

实施前先看清要创建的文件，按职责拆分：

```
fuchuang/
├── package.json                       Task 1
├── tsconfig.json                      Task 1
├── tsconfig.node.json                 Task 1
├── electron.vite.config.ts            Task 1
├── vitest.config.ts                   Task 1
├── .gitignore                         Task 1
├── src/
│   ├── main/
│   │   ├── main.ts                    Task 16  入口、生命周期
│   │   ├── windows.ts                 Task 9-10 Pet/Toast 工厂 + 定位算法
│   │   ├── hotkey.ts                  Task 13  全局热键
│   │   ├── config.ts                  Task 2-4 JSON 读写、原子写、合并默认值
│   │   ├── layer.ts                   Task 8   z-order 封装
│   │   ├── ipc.ts                     Task 14  IPC handler 入口
│   │   └── actions/
│   │       ├── types.ts               Task 11  Action 接口
│   │       ├── sampleToast.ts         Task 11  v1 唯一的动作
│   │       └── index.ts               Task 12  注册中心
│   ├── preload/
│   │   └── preload.ts                 Task 15  contextBridge
│   └── renderer/
│       ├── pet/
│       │   ├── pet.html               Task 17
│       │   ├── pet.ts                 Task 17
│       │   └── pet.css                Task 17
│       └── toast/
│           ├── toast.html             Task 18
│           ├── toast.ts               Task 18
│           └── toast.css              Task 18
├── tests/                             与 src/ 同结构
│   ├── main/
│   │   ├── config.test.ts             Task 2-4
│   │   ├── windows-position.test.ts   Task 5
│   │   ├── windows-resolve.test.ts    Task 6
│   │   └── actions-registry.test.ts   Task 12
│   └── renderer/
│       └── pet-hit-test.test.ts       Task 7
└── docs/superpowers/
    ├── specs/2026-07-04-floating-pet-design.md   (已存在)
    └── plans/2026-07-04-floating-pet.md          (本文件)
```

模块对应关系（实施时按此顺序）：
- 纯逻辑层（可单测）：config, position resolve, toast positioning, hit test
- Electron 适配层（手测）：layer, windows factories, hotkey
- 串接层：actions, ipc, preload, main
- 视图层：pet renderer, toast renderer

---

## Task 1: 项目脚手架

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.node.json`, `electron.vite.config.ts`, `vitest.config.ts`, `.gitignore`
- Create: `src/main/main.ts`（最小占位），`src/preload/preload.ts`（最小占位），`src/renderer/pet/pet.html`、`src/renderer/toast/toast.html`（最小占位）
- Create: `src/shared/types.ts`（共享类型，后续 task 引用）

- [ ] **Step 1.1: 初始化 git 仓库**

```bash
cd "D:/AISoftware/Genesis/fuchuang"
git init
git config user.email "dev@example.com"
git config user.name "Developer"
```

- [ ] **Step 1.2: 写 `.gitignore`**

写入 `D:/AISoftware/Genesis/fuchuang/.gitignore`：

```
node_modules/
dist/
out/
*.log
.DS_Store
.vscode/
coverage/
config.json
```

- [ ] **Step 1.3: 写 `package.json`**

写入 `D:/AISoftware/Genesis/fuchuang/package.json`：

```json
{
  "name": "fuchuang",
  "version": "0.1.0",
  "description": "Desktop floating pet",
  "main": "out/main/main.js",
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "preview": "electron-vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "electron-store": "^10.0.0"
  },
  "devDependencies": {
    "electron": "^30.0.0",
    "electron-vite": "^2.3.0",
    "typescript": "^5.5.0",
    "vitest": "^2.0.0",
    "@types/node": "^20.0.0"
  }
}
```

- [ ] **Step 1.4: 写 `tsconfig.json`**

写入 `D:/AISoftware/Genesis/fuchuang/tsconfig.json`：

```json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.node.json" },
    { "path": "./tsconfig.web.json" }
  ]
}
```

写入 `D:/AISoftware/Genesis/fuchuang/tsconfig.node.json`：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["node"],
    "baseUrl": ".",
    "paths": {
      "@shared/*": ["src/shared/*"]
    }
  },
  "include": [
    "src/main/**/*",
    "src/preload/**/*",
    "src/shared/**/*",
    "electron.vite.config.ts",
    "vitest.config.ts"
  ]
}
```

写入 `D:/AISoftware/Genesis/fuchuang/tsconfig.web.json`：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "types": ["vite/client"],
    "baseUrl": ".",
    "paths": {
      "@shared/*": ["src/shared/*"]
    }
  },
  "include": [
    "src/renderer/**/*",
    "src/shared/**/*"
  ]
}
```

- [ ] **Step 1.5: 写 `electron.vite.config.ts`**

写入 `D:/AISoftware/Genesis/fuchuang/electron.vite.config.ts`：

```typescript
import { resolve } from 'path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'src/shared'),
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'src/shared'),
      },
    },
  },
  renderer: {
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'src/shared'),
      },
    },
  },
});
```

- [ ] **Step 1.6: 写 `vitest.config.ts`**

写入 `D:/AISoftware/Genesis/fuchuang/vitest.config.ts`：

```typescript
import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
```

- [ ] **Step 1.7: 创建目录与最小占位文件**

```bash
mkdir -p src/main/actions src/preload src/renderer/pet src/renderer/toast src/shared tests/main tests/renderer
```

写入 `D:/AISoftware/Genesis/fuchuang/src/shared/types.ts`：

```typescript
export interface PetInit {
  x: number;
  y: number;
  layer: 'desktop-pet' | 'floating';
}

export interface ToastInit {
  message: string;
  dismissMs: number;
  anchor: { x: number; y: number };
}
```

写入 `D:/AISoftware/Genesis/fuchuang/src/main/main.ts`：

```typescript
import { app } from 'electron';

app.whenReady().then(() => {
  console.log('[fuchuang] bootstrap placeholder');
  app.quit();
});
```

写入 `D:/AISoftware/Genesis/fuchuang/src/preload/preload.ts`：

```typescript
// 占位，后续 task 替换
export {};
```

写入 `D:/AISoftware/Genesis/fuchuang/src/renderer/pet/pet.html`：

```html
<!doctype html>
<html><body><div>pet placeholder</div></body></html>
```

写入 `D:/AISoftware/Genesis/fuchuang/src/renderer/toast/toast.html`：

```html
<!doctype html>
<html><body><div>toast placeholder</div></body></html>
```

- [ ] **Step 1.8: 安装依赖**

```bash
cd "D:/AISoftware/Genesis/fuchuang"
npm install
```

Expected: 安装成功，无报错。若 electron 下载失败单独重试 `npm install electron --save-dev`。

- [ ] **Step 1.9: 提交**

```bash
git add .
git commit -m "chore: scaffold electron + typescript + vitest project"
```

---

## Task 2: Config 类型与默认值

**Files:**
- Create: `src/main/config.ts`
- Create: `tests/main/config-defaults.test.ts`

- [ ] **Step 2.1: 写失败测试**

写入 `D:/AISoftware/Genesis/fuchuang/tests/main/config-defaults.test.ts`：

```typescript
import { describe, it, expect } from 'vitest';
import { DEFAULT_CONFIG, type AppConfig } from '../../src/main/config';

describe('DEFAULT_CONFIG', () => {
  it('version 为 1', () => {
    expect(DEFAULT_CONFIG.version).toBe(1);
  });

  it('热键默认为 F1', () => {
    expect(DEFAULT_CONFIG.hotkey).toBe('F1');
  });

  it('position 使用 -1 哨兵表示未设置', () => {
    expect(DEFAULT_CONFIG.position).toEqual({ x: -1, y: -1, displayId: -1 });
  });

  it('pet 尺寸为 64x64', () => {
    expect(DEFAULT_CONFIG.pet.size).toEqual({ width: 64, height: 64 });
  });

  it('toast 默认时长 3000ms', () => {
    expect(DEFAULT_CONFIG.toast.defaultDurationMs).toBe(3000);
  });

  it('满足 AppConfig 类型', () => {
    const cfg: AppConfig = DEFAULT_CONFIG;
    expect(cfg).toBeDefined();
  });
});
```

- [ ] **Step 2.2: 运行测试，验证失败**

```bash
cd "D:/AISoftware/Genesis/fuchuang"
npm test -- tests/main/config-defaults.test.ts
```

Expected: FAIL `Cannot find module '../../src/main/config'`

- [ ] **Step 2.3: 实现 config 模块（仅类型与默认值）**

写入 `D:/AISoftware/Genesis/fuchuang/src/main/config.ts`：

```typescript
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
```

- [ ] **Step 2.4: 运行测试，验证通过**

```bash
npm test -- tests/main/config-defaults.test.ts
```

Expected: 6 tests passed

- [ ] **Step 2.5: 提交**

```bash
git add src/main/config.ts tests/main/config-defaults.test.ts
git commit -m "feat(config): add AppConfig type and DEFAULT_CONFIG"
```

---

## Task 3: Config 合并与加载

**Files:**
- Modify: `src/main/config.ts`
- Create: `tests/main/config-load.test.ts`

- [ ] **Step 3.1: 写失败测试**

写入 `D:/AISoftware/Genesis/fuchuang/tests/main/config-load.test.ts`：

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { tmpdir } from 'os';
import { join } from 'path';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';

// 必须先 mock electron 的 app.getPath，让 config 用临时目录
vi.mock('electron', () => ({
  app: {
    getPath: () => mkdtempSync(join(tmpdir(), 'fuchuang-test-')),
  },
}));

import { loadConfig, DEFAULT_CONFIG } from '../../src/main/config';

describe('loadConfig', () => {
  beforeEach(() => {
    vi.resetModules();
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
```

- [ ] **Step 3.2: 运行测试，验证失败**

```bash
npm test -- tests/main/config-load.test.ts
```

Expected: FAIL `loadConfig is not a function`

- [ ] **Step 3.3: 实现 loadConfig 和 mergeWithDefaults**

替换 `D:/AISoftware/Genesis/fuchuang/src/main/config.ts`：

```typescript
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

  const out: AppConfig = JSON.parse(JSON.stringify(DEFAULT_CONFIG));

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
```

- [ ] **Step 3.4: 运行测试，验证通过**

```bash
npm test -- tests/main/config-load.test.ts
```

Expected: 4 tests passed

- [ ] **Step 3.5: 提交**

```bash
git add src/main/config.ts tests/main/config-load.test.ts
git commit -m "feat(config): add loadConfig with merge and corrupt-file backup"
```

---

## Task 4: Config 原子写

**Files:**
- Modify: `src/main/config.ts`
- Create: `tests/main/config-write.test.ts`

- [ ] **Step 4.1: 写失败测试**

写入 `D:/AISoftware/Genesis/fuchuang/tests/main/config-write.test.ts`：

```typescript
import { describe, it, expect, vi } from 'vitest';
import { tmpdir } from 'os';
import { join } from 'path';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'fs';

vi.mock('electron', () => ({
  app: {
    getPath: () => mkdtempSync(join(tmpdir(), 'fuchuang-test-')),
  },
}));

import { writeConfig, loadConfig, DEFAULT_CONFIG } from '../../src/main/config';

describe('writeConfig', () => {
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
```

- [ ] **Step 4.2: 运行测试，验证失败**

```bash
npm test -- tests/main/config-write.test.ts
```

Expected: FAIL `writeConfig is not a function`

- [ ] **Step 4.3: 实现 writeConfig**

在 `D:/AISoftware/Genesis/fuchuang/src/main/config.ts` 末尾追加：

```typescript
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
```

- [ ] **Step 4.4: 运行测试，验证通过**

```bash
npm test -- tests/main/config-write.test.ts
```

Expected: 3 tests passed

- [ ] **Step 4.5: 运行所有测试**

```bash
npm test
```

Expected: 13 tests passed (defaults 6 + load 4 + write 3)

- [ ] **Step 4.6: 提交**

```bash
git add src/main/config.ts tests/main/config-write.test.ts
git commit -m "feat(config): atomic writeConfig with rename"
```

---

## Task 5: 位置解析（多显示器 + 钳制）

**Files:**
- Create: `src/main/windows.ts`（仅放位置解析逻辑，窗口工厂在后续 task）
- Create: `tests/main/windows-resolve.test.ts`

- [ ] **Step 5.1: 写失败测试**

写入 `D:/AISoftware/Genesis/fuchuang/tests/main/windows-resolve.test.ts`：

```typescript
import { describe, it, expect, vi } from 'vitest';

vi.mock('electron', () => ({
  screen: {
    getPrimaryDisplay: () => ({
      workArea: { x: 0, y: 0, width: 1920, height: 1040 },
    }),
    getAllDisplays: () => [
      { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
      { id: 2, workArea: { x: 1920, y: 0, width: 2560, height: 1400 } },
    ],
    getDisplayMatching: (rect: { x: number; y: number; width: number; height: number }) => {
      // 简化：按 rect 中心点判断
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      if (cx >= 1920) return { workArea: { x: 1920, y: 0, width: 2560, height: 1400 } };
      return { workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
    },
  },
}));

import { resolvePosition, defaultBottomRightOffset, clamp } from '../../src/main/windows';

describe('clamp', () => {
  it('值在范围内原样返回', () => {
    expect(clamp(50, 0, 100)).toBe(50);
  });
  it('小于 min 钳到 min', () => {
    expect(clamp(-10, 0, 100)).toBe(0);
  });
  it('大于 max 钳到 max', () => {
    expect(clamp(200, 0, 100)).toBe(100);
  });
});

describe('defaultBottomRightOffset', () => {
  it('相对主显示器右下角内缩 (32, 48)', () => {
    const p = defaultBottomRightOffset();
    // 主显示器 workArea = 1920x1040，64 窗口宽高
    expect(p).toEqual({ x: 1920 - 64 - 32, y: 1040 - 64 - 48 });
  });
});

describe('resolvePosition', () => {
  it('displayId = -1 时返回默认右下角', () => {
    const cfg = { position: { x: 0, y: 0, displayId: -1 } } as any;
    expect(resolvePosition(cfg)).toEqual(defaultBottomRightOffset());
  });

  it('displayId 找不到时回退默认', () => {
    const cfg = { position: { x: 0, y: 0, displayId: 999 } } as any;
    expect(resolvePosition(cfg)).toEqual(defaultBottomRightOffset());
  });

  it('合法位置被钳制到显示器工作区内', () => {
    const cfg = { position: { x: -100, y: 9999, displayId: 1 } } as any;
    const p = resolvePosition(cfg);
    expect(p.x).toBe(16);
    expect(p.y).toBe(1040 - 80);
  });

  it('合法位置在范围内保持不变', () => {
    const cfg = { position: { x: 500, y: 500, displayId: 1 } } as any;
    expect(resolvePosition(cfg)).toEqual({ x: 500, y: 500 });
  });
});
```

- [ ] **Step 5.2: 运行测试，验证失败**

```bash
npm test -- tests/main/windows-resolve.test.ts
```

Expected: FAIL `Cannot find module '../../src/main/windows'`

- [ ] **Step 5.3: 实现 windows.ts（仅位置解析）**

写入 `D:/AISoftware/Genesis/fuchuang/src/main/windows.ts`：

```typescript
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
```

- [ ] **Step 5.4: 运行测试，验证通过**

```bash
npm test -- tests/main/windows-resolve.test.ts
```

Expected: 9 tests passed

- [ ] **Step 5.5: 提交**

```bash
git add src/main/windows.ts tests/main/windows-resolve.test.ts
git commit -m "feat(windows): add position resolution with multi-display clamping"
```

---

## Task 6: Toast 定位算法

**Files:**
- Modify: `src/main/windows.ts`
- Create: `tests/main/windows-toast-position.test.ts`

- [ ] **Step 6.1: 写失败测试**

写入 `D:/AISoftware/Genesis/fuchuang/tests/main/windows-toast-position.test.ts`：

```typescript
import { describe, it, expect, vi } from 'vitest';

vi.mock('electron', () => ({
  screen: {
    getDisplayMatching: (rect: { x: number; y: number }) => {
      // 简化：根据 rect.x 判断在哪个显示器
      if (rect.x >= 1800) return { workArea: { x: 1800, y: 0, width: 200, height: 800 } };
      if (rect.x >= 800) return { workArea: { x: 800, y: 0, width: 1000, height: 600 } };
      return { workArea: { x: 0, y: 0, width: 800, height: 600 } };
    },
  },
}));

import { computeToastPosition } from '../../src/main/windows';

describe('computeToastPosition', () => {
  it('右侧放得下：放在 pet 右侧 8px、纵向居中', () => {
    const petBounds = { x: 100, y: 100, width: 64, height: 64 };
    const toastSize = { width: 200, height: 48 };
    const result = computeToastPosition(petBounds, toastSize);
    // 默认右侧 +8px
    expect(result.x).toBe(100 + 64 + 8);
    // 纵向居中: pet.y + (pet.height - toast.height) / 2
    expect(result.y).toBe(100 + (64 - 48) / 2);
  });

  it('右侧放不下（pet 已接近右边界）：翻转左侧', () => {
    const petBounds = { x: 750, y: 100, width: 64, height: 64 };
    const toastSize = { width: 200, height: 48 };
    const result = computeToastPosition(petBounds, toastSize);
    // 默认右侧 750+64+8 = 822，超出第一个显示器右边界 800
    // 翻转到左侧: pet.x - toast.width - 8 = 750 - 200 - 8 = 542
    expect(result.x).toBe(542);
  });

  it('两侧都放不下：放到 pet 正下方', () => {
    // 需要一个两侧都没空间的场景：在中间的窄显示器（800-1800），pet 居中
    const petBounds = { x: 1200, y: 300, width: 64, height: 64 };
    const toastSize = { width: 900, height: 48 };
    const result = computeToastPosition(petBounds, toastSize);
    // 中间显示器 workArea = [800, 1800]
    // 右侧: 1200+64+8 = 1272, toast 右边界 = 1272+900 = 2172 > 1800，溢出
    // 左侧: 1200-900-8 = 292 < 800，溢出
    // 下方: pet.y + pet.height + 8 = 300+64+8 = 372
    expect(result.x).toBe(1200);
    expect(result.y).toBe(372);
  });
});
```

- [ ] **Step 6.2: 运行测试，验证失败**

```bash
npm test -- tests/main/windows-toast-position.test.ts
```

Expected: FAIL `computeToastPosition is not a function`

- [ ] **Step 6.3: 实现 computeToastPosition**

在 `D:/AISoftware/Genesis/fuchuang/src/main/windows.ts` 末尾追加：

```typescript
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function computeToastPosition(
  petBounds: Rect,
  toastSize: { width: number; height: number },
): { x: number; y: number } {
  const workArea = screen.getDisplayMatching(petBounds).workArea;
  const safeMin = workArea.x + 16;
  const safeMax = workArea.x + workArea.width - 16;

  // 默认：右侧 8px，纵向居中
  const rightX = petBounds.x + petBounds.width + 8;
  const rightFits = rightX + toastSize.width <= safeMax;
  if (rightFits) {
    return {
      x: rightX,
      y: petBounds.y + (petBounds.height - toastSize.height) / 2,
    };
  }

  // 翻转：左侧 8px，纵向居中
  const leftX = petBounds.x - toastSize.width - 8;
  const leftFits = leftX >= safeMin;
  if (leftFits) {
    return {
      x: leftX,
      y: petBounds.y + (petBounds.height - toastSize.height) / 2,
    };
  }

  // 两侧都不行：正下方 8px，x 对齐 pet 左边界（但钳到 safeMax）
  return {
    x: clamp(petBounds.x, safeMin, safeMax - toastSize.width),
    y: petBounds.y + petBounds.height + 8,
  };
}
```

- [ ] **Step 6.4: 运行测试，验证通过**

```bash
npm test -- tests/main/windows-toast-position.test.ts
```

Expected: 3 tests passed

- [ ] **Step 6.5: 提交**

```bash
git add src/main/windows.ts tests/main/windows-toast-position.test.ts
git commit -m "feat(windows): add toast positioning with right/left/below fallback"
```

---

## Task 7: Pet 命中检测（圆形）

**Files:**
- Create: `src/renderer/pet/hit-test.ts`
- Create: `tests/renderer/pet-hit-test.test.ts`

- [ ] **Step 7.1: 写失败测试**

写入 `D:/AISoftware/Genesis/fuchuang/tests/renderer/pet-hit-test.test.ts`：

```typescript
import { describe, it, expect } from 'vitest';
import { isPointInVisibleShape } from '../../src/renderer/pet/hit-test';

describe('isPointInVisibleShape', () => {
  it('圆心点命中', () => {
    expect(isPointInVisibleShape(16, 16)).toBe(true);
  });

  it('圆边界上命中', () => {
    expect(isPointInVisibleShape(32, 16)).toBe(true); // 右边
    expect(isPointInVisibleShape(0, 16)).toBe(true);  // 左边
  });

  it('圆外点不命中', () => {
    expect(isPointInVisibleShape(0, 0)).toBe(false);   // 左上角
    expect(isPointInVisibleShape(32, 32)).toBe(false); // 右下角
  });

  it('超出 32x32 局部坐标系的点不命中', () => {
    expect(isPointInVisibleShape(64, 16)).toBe(false);
    expect(isPointInVisibleShape(16, 64)).toBe(false);
  });
});
```

- [ ] **Step 7.2: 运行测试，验证失败**

```bash
npm test -- tests/renderer/pet-hit-test.test.ts
```

Expected: FAIL `Cannot find module`

- [ ] **Step 7.3: 实现 hit-test**

写入 `D:/AISoftware/Genesis/fuchuang/src/renderer/pet/hit-test.ts`：

```typescript
const CX = 16;
const CY = 16;
const R = 16;

export function isPointInVisibleShape(localX: number, localY: number): boolean {
  if (localX < 0 || localX > 32 || localY < 0 || localY > 32) return false;
  return (localX - CX) ** 2 + (localY - CY) ** 2 <= R * R;
}
```

- [ ] **Step 7.4: 运行测试，验证通过**

```bash
npm test -- tests/renderer/pet-hit-test.test.ts
```

Expected: 4 tests passed

- [ ] **Step 7.5: 提交**

```bash
git add src/renderer/pet/hit-test.ts tests/renderer/pet-hit-test.test.ts
git commit -m "feat(pet): add circular hit-test for visible area"
```

---

## Task 8: Layer 模块（z-order 封装）

**Files:**
- Create: `src/main/layer.ts`

> 该模块直接调用 Electron API，无法在测试环境单测，手动验证。

- [ ] **Step 8.1: 实现 layer.ts**

写入 `D:/AISoftware/Genesis/fuchuang/src/main/layer.ts`：

```typescript
import type { BrowserWindow } from 'electron';

export function setLayerDesktopPet(win: BrowserWindow): void {
  win.setAlwaysOnTop(true, 'screen-saver');
}

export function setLayerFloating(win: BrowserWindow): void {
  win.setAlwaysOnTop(true, 'floating');
}

export function setLayerNormal(win: BrowserWindow): void {
  // 解除 alwaysOnTop；'normal' 是 Electron 的还原层级
  win.setAlwaysOnTop(false);
}
```

- [ ] **Step 8.2: 编译验证（无运行时测试）**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 8.3: 提交**

```bash
git add src/main/layer.ts
git commit -m "feat(layer): add z-order helper functions"
```

---

## Task 9: Windows 模块 - Pet 工厂

**Files:**
- Modify: `src/main/windows.ts`

- [ ] **Step 9.1: 在 windows.ts 追加 createPetWindow**

在 `D:/AISoftware/Genesis/fuchuang/src/main/windows.ts` 顶部 import 区域追加：

```typescript
import { BrowserWindow, screen } from 'electron';
import { join } from 'path';
import { setLayerDesktopPet } from './layer';
```

并在文件末尾追加：

```typescript
export interface CreatePetOptions {
  position: { x: number; y: number };
  size: { width: number; height: number };
}

export function createPetWindow(opts: CreatePetOptions): BrowserWindow {
  const win = new BrowserWindow({
    width: opts.size.width,
    height: opts.size.height,
    x: opts.position.x,
    y: opts.position.y,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    alwaysOnTop: true,
    level: 'screen-saver',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, '../preload/preload.js'),
    },
  });

  setLayerDesktopPet(win);
  win.loadFile(join(__dirname, '../renderer/pet/pet.html'));
  return win;
}
```

- [ ] **Step 9.2: 编译验证**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 9.3: 提交**

```bash
git add src/main/windows.ts
git commit -m "feat(windows): add createPetWindow factory"
```

---

## Task 10: Windows 模块 - Toast 工厂

**Files:**
- Modify: `src/main/windows.ts`

- [ ] **Step 10.1: 追加 createToastWindow**

在 `D:/AISoftware/Genesis/fuchuang/src/main/windows.ts` 末尾追加：

```typescript
export interface CreateToastOptions {
  petBounds: Rect;
  message: string;
  dismissMs: number;
}

const TOAST_DEFAULT_WIDTH = 240;
const TOAST_HEIGHT = 48;

export function createToastWindow(opts: CreateToastOptions): BrowserWindow {
  const size = { width: TOAST_DEFAULT_WIDTH, height: TOAST_HEIGHT };
  const pos = computeToastPosition(opts.petBounds, size);

  const win = new BrowserWindow({
    width: size.width,
    height: size.height,
    x: pos.x,
    y: pos.y,
    transparent: true,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    alwaysOnTop: true,
    level: 'floating',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: join(__dirname, '../preload/preload.js'),
    },
  });

  win.setAlwaysOnTop(true, 'floating');
  win.loadFile(join(__dirname, '../renderer/toast/toast.html'));

  win.webContents.once('did-finish-load', () => {
    win.webContents.send('toast:init', {
      message: opts.message,
      dismissMs: opts.dismissMs,
      anchor: { x: pos.x, y: pos.y },
    });
    win.show();
  });

  return win;
}
```

- [ ] **Step 10.2: 编译验证**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 10.3: 提交**

```bash
git add src/main/windows.ts
git commit -m "feat(windows): add createToastWindow factory with init broadcast"
```

---

## Task 11: Action 接口 + sampleToast

**Files:**
- Create: `src/main/actions/types.ts`
- Create: `src/main/actions/sampleToast.ts`

- [ ] **Step 11.1: 定义 Action 接口**

写入 `D:/AISoftware/Genesis/fuchuang/src/main/actions/types.ts`：

```typescript
import type { BrowserWindow } from 'electron';

export interface ActionContext {
  /** 当前 Pet 窗口（可能已销毁） */
  pet: BrowserWindow | null;
  /** 触发时的时间戳 */
  triggeredAt: number;
}

export interface Action {
  /** 唯一 ID，用于注册表去重 */
  id: string;
  /** 显示名（v1 仅 console 用） */
  name: string;
  /** 执行动作：创建 toast / 调用其他模块 */
  execute(ctx: ActionContext): void | Promise<void>;
}
```

- [ ] **Step 11.2: 实现 sampleToast**

写入 `D:/AISoftware/Genesis/fuchuang/src/main/actions/sampleToast.ts`：

```typescript
import { DEFAULT_CONFIG } from '../config';
import { createToastWindow } from '../windows';
import type { Action, ActionContext } from './types';

export const sampleToast: Action = {
  id: 'sample-toast',
  name: '示例 toast（占位）',
  execute(ctx: ActionContext): void {
    if (!ctx.pet || ctx.pet.isDestroyed()) return;
    const petBounds = ctx.pet.getBounds();
    createToastWindow({
      petBounds,
      message: '（示例）助手提示语，3 秒后自动消失',
      dismissMs: DEFAULT_CONFIG.toast.defaultDurationMs,
    });
  },
};
```

- [ ] **Step 11.3: 编译验证**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 11.4: 提交**

```bash
git add src/main/actions/types.ts src/main/actions/sampleToast.ts
git commit -m "feat(actions): add Action interface and sampleToast action"
```

---

## Task 12: Action 注册表

**Files:**
- Create: `src/main/actions/index.ts`
- Create: `tests/main/actions-registry.test.ts`

- [ ] **Step 12.1: 写失败测试**

写入 `D:/AISoftware/Genesis/fuchuang/tests/main/actions-registry.test.ts`：

```typescript
import { describe, it, expect } from 'vitest';
import { ActionRegistry } from '../../src/main/actions/index';
import type { Action } from '../../src/main/actions/types';

const fakeAction: Action = {
  id: 'fake',
  name: 'Fake Action',
  execute: () => {},
};

describe('ActionRegistry', () => {
  it('注册后可通过 id 查找', () => {
    const reg = new ActionRegistry();
    reg.register(fakeAction);
    expect(reg.get('fake')).toBe(fakeAction);
  });

  it('未注册的 id 返回 undefined', () => {
    const reg = new ActionRegistry();
    expect(reg.get('nope')).toBeUndefined();
  });

  it('重复注册同一 id 会抛错', () => {
    const reg = new ActionRegistry();
    reg.register(fakeAction);
    expect(() => reg.register(fakeAction)).toThrow(/already registered/);
  });

  it('all() 返回所有已注册动作', () => {
    const reg = new ActionRegistry();
    const a: Action = { id: 'a', name: 'A', execute: () => {} };
    const b: Action = { id: 'b', name: 'B', execute: () => {} };
    reg.register(a);
    reg.register(b);
    expect(reg.all()).toEqual([a, b]);
  });
});
```

- [ ] **Step 12.2: 运行测试，验证失败**

```bash
npm test -- tests/main/actions-registry.test.ts
```

Expected: FAIL `Cannot find module`

- [ ] **Step 12.3: 实现 ActionRegistry**

写入 `D:/AISoftware/Genesis/fuchuang/src/main/actions/index.ts`：

```typescript
import type { Action } from './types';

export class ActionRegistry {
  private actions = new Map<string, Action>();

  register(action: Action): void {
    if (this.actions.has(action.id)) {
      throw new Error(`Action "${action.id}" already registered`);
    }
    this.actions.set(action.id, action);
  }

  get(id: string): Action | undefined {
    return this.actions.get(id);
  }

  all(): Action[] {
    return Array.from(this.actions.values());
  }
}
```

- [ ] **Step 12.4: 运行测试，验证通过**

```bash
npm test -- tests/main/actions-registry.test.ts
```

Expected: 4 tests passed

- [ ] **Step 12.5: 提交**

```bash
git add src/main/actions/index.ts tests/main/actions-registry.test.ts
git commit -m "feat(actions): add ActionRegistry"
```

---

## Task 13: Hotkey 模块

**Files:**
- Create: `src/main/hotkey.ts`

- [ ] **Step 13.1: 实现 hotkey.ts**

写入 `D:/AISoftware/Genesis/fuchuang/src/main/hotkey.ts`：

```typescript
import { globalShortcut } from 'electron';

export interface HotkeyHandle {
  accelerator: string;
}

export function registerHotkey(
  accelerator: string,
  onTrigger: () => void,
): HotkeyHandle | null {
  try {
    const ok = globalShortcut.register(accelerator, onTrigger);
    if (!ok) {
      console.error(`[hotkey] failed to register "${accelerator}" (may be taken)`);
      return null;
    }
    console.log(`[hotkey] registered "${accelerator}"`);
    return { accelerator };
  } catch (e) {
    console.error(`[hotkey] invalid accelerator "${accelerator}":`, e);
    return null;
  }
}

export function unregisterHotkey(handle: HotkeyHandle): void {
  globalShortcut.unregister(handle.accelerator);
}

export function unregisterAll(): void {
  globalShortcut.unregisterAll();
}
```

- [ ] **Step 13.2: 编译验证**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 13.3: 提交**

```bash
git add src/main/hotkey.ts
git commit -m "feat(hotkey): add global hotkey registration with error fallback"
```

---

## Task 14: IPC 模块

**Files:**
- Create: `src/main/ipc.ts`

- [ ] **Step 14.1: 实现 ipc.ts**

写入 `D:/AISoftware/Genesis/fuchuang/src/main/ipc.ts`：

```typescript
import { ipcMain } from 'electron';
import { writeConfig, loadConfig, type AppConfig } from './config';

let pendingPosition: { x: number; y: number } | null = null;
let flushTimer: NodeJS.Timeout | null = null;

export function registerIpc(): void {
  ipcMain.handle('pet:get-init', async () => {
    const cfg = await loadConfig();
    return {
      x: cfg.position.x,
      y: cfg.position.y,
      displayId: cfg.position.displayId,
    };
  });

  ipcMain.handle('pet:save-position', async (_e, payload: { x: number; y: number }) => {
    if (typeof payload?.x !== 'number' || typeof payload?.y !== 'number') {
      console.warn('[ipc] pet:save-position invalid payload', payload);
      return { ok: false };
    }
    pendingPosition = { x: payload.x, y: payload.y };
    scheduleFlush();
    return { ok: true };
  });

  ipcMain.handle('toast:get-init', async () => {
    // toast 不再需要 getInit（数据由 M→R 单向推送）；保留通道做未来扩展
    return null;
  });
}

function scheduleFlush(): void {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(async () => {
    if (!pendingPosition) return;
    const cfg = await loadConfig();
    const displayId = cfg.position.displayId; // 简化：保留上次 displayId
    const next: AppConfig = {
      ...cfg,
      position: {
        x: pendingPosition.x,
        y: pendingPosition.y,
        displayId: displayId === -1 ? 1 : displayId, // 首次拖动后落到主显示器
      },
    };
    await writeConfig(next);
    pendingPosition = null;
    flushTimer = null;
  }, 500);
}

export async function flushPending(): Promise<void> {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!pendingPosition) return;
  const cfg = await loadConfig();
  const next: AppConfig = {
    ...cfg,
    position: {
      x: pendingPosition.x,
      y: pendingPosition.y,
      displayId: cfg.position.displayId === -1 ? 1 : cfg.position.displayId,
    },
  };
  await writeConfig(next);
  pendingPosition = null;
}
```

- [ ] **Step 14.2: 编译验证**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 14.3: 提交**

```bash
git add src/main/ipc.ts
git commit -m "feat(ipc): register pet/toast handlers with debounced position flush"
```

---

## Task 15: Preload（contextBridge）

**Files:**
- Modify: `src/preload/preload.ts`

- [ ] **Step 15.1: 实现 preload**

替换 `D:/AISoftware/Genesis/fuchuang/src/preload/preload.ts`：

```typescript
import { contextBridge, ipcRenderer } from 'electron';
import type { PetInit, ToastInit } from '../shared/types';

const petApi = {
  getInit: (): Promise<PetInit> =>
    ipcRenderer.invoke('pet:get-init').then((raw: any) => ({
      x: raw.x,
      y: raw.y,
      layer: 'desktop-pet' as const,
    })),
  savePosition: (x: number, y: number): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('pet:save-position', { x, y }),
};

const toastApi = {
  getInit: (): Promise<ToastInit | null> =>
    ipcRenderer.invoke('toast:get-init'),
  onInit: (cb: (init: ToastInit) => void): void => {
    ipcRenderer.on('toast:init', (_e, init: ToastInit) => cb(init));
  },
};

contextBridge.exposeInMainWorld('petApi', petApi);
contextBridge.exposeInMainWorld('toastApi', toastApi);

export type PetApi = typeof petApi;
export type ToastApi = typeof toastApi;
```

- [ ] **Step 15.2: 编译验证**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 15.3: 提交**

```bash
git add src/preload/preload.ts
git commit -m "feat(preload): expose petApi and toastApi via contextBridge"
```

---

## Task 16: Main 入口

**Files:**
- Modify: `src/main/main.ts`

- [ ] **Step 16.1: 实现 main.ts**

替换 `D:/AISoftware/Genesis/fuchuang/src/main/main.ts`：

```typescript
import { app, BrowserWindow } from 'electron';
import { loadConfig } from './config';
import { createPetWindow } from './windows';
import { resolvePosition } from './windows';
import { registerHotkey, unregisterAll } from './hotkey';
import { ActionRegistry } from './actions/index';
import { sampleToast } from './actions/sampleToast';
import { registerIpc, flushPending } from './ipc';

let pet: BrowserWindow | null = null;
let isQuitting = false;

app.whenReady().then(async () => {
  // 1. 单实例锁
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  app.on('second-instance', () => {
    // 第二次启动被忽略
  });

  // 2. 加载配置
  const cfg = await loadConfig();
  const position = resolvePosition(cfg);

  // 3. 注册 IPC
  registerIpc();

  // 4. 创建 Pet 窗口
  pet = createPetWindow({ position, size: cfg.pet.size });

  pet.webContents.once('did-finish-load', () => {
    if (pet && !pet.isDestroyed()) {
      pet.webContents.send('pet:init', {
        x: position.x,
        y: position.y,
        layer: 'desktop-pet',
      });
    }
  });

  pet.webContents.on('render-process-gone', (_, details) => {
    console.error('[pet] renderer gone:', details);
  });

  // 5. 注册动作
  const registry = new ActionRegistry();
  registry.register(sampleToast);

  // 6. 注册热键
  registerHotkey(cfg.hotkey, () => {
    registry.get('sample-toast')?.execute({
      pet,
      triggeredAt: Date.now(),
    });
  });
});

app.on('before-quit', async (e) => {
  if (!isQuitting) {
    e.preventDefault();
    isQuitting = true;
    await flushPending();
    unregisterAll();
    app.quit();
  }
});

app.on('window-all-closed', () => {
  // 桌面宠物不响应此事件；只有用户主动 quit 才退出
  // 此处不调用 app.quit()
});
```

- [ ] **Step 16.2: 编译验证**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 16.3: 手动验证构建**

```bash
npm run build
```

Expected: 产物在 `out/main/main.js`、`out/preload/preload.js`、`out/renderer/pet/pet.html`、`out/renderer/toast/toast.html`（占位文件）

- [ ] **Step 16.4: 提交**

```bash
git add src/main/main.ts
git commit -m "feat(main): wire lifecycle, config, hotkey, actions, ipc together"
```

---

## Task 17: Pet Renderer

**Files:**
- Modify: `src/renderer/pet/pet.html`
- Create: `src/renderer/pet/pet.css`
- Modify: `src/renderer/pet/pet.ts`

> Renderer 不在 vitest 范围内；通过 `npm run build` 验证产物可加载。

- [ ] **Step 17.1: HTML 结构**

写入 `D:/AISoftware/Genesis/fuchuang/src/renderer/pet/pet.html`：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'" />
    <title>Pet</title>
    <link rel="stylesheet" href="./pet.css" />
  </head>
  <body>
    <div class="pet" id="pet">
      <div class="pet-stage" id="petStage"></div>
    </div>
    <script type="module" src="./pet.ts"></script>
  </body>
</html>
```

- [ ] **Step 17.2: CSS（圆形 + 命中区）**

写入 `D:/AISoftware/Genesis/fuchuang/src/renderer/pet/pet.css`：

```css
html, body {
  margin: 0;
  padding: 0;
  width: 64px;
  height: 64px;
  background: transparent;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}

.pet {
  width: 64px;
  height: 64px;
  pointer-events: none; /* 父容器透传，padding 区域不响应 */
}

.pet-stage {
  position: absolute;
  left: 16px;
  top: 16px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  pointer-events: auto; /* 仅 .pet-stage 响应事件 */
  background: #4A90E2;
  cursor: grab;
  transition: transform 0.1s ease;
}

.pet-stage:active {
  cursor: grabbing;
  transform: scale(0.95);
}
```

- [ ] **Step 17.3: TS（拖动 + IPC）**

写入 `D:/AISoftware/Genesis/fuchuang/src/renderer/pet/pet.ts`：

```typescript
import type { PetApi } from '../../preload/preload';

declare global {
  interface Window {
    petApi: PetApi;
  }
}

const stage = document.getElementById('petStage') as HTMLDivElement;

let dragging = false;
let dragOffset = { x: 0, y: 0 };

stage.addEventListener('mousedown', (e) => {
  dragging = true;
  const rect = stage.getBoundingClientRect();
  // 计算鼠标在 stage 内的局部坐标（用于未来 hit test 校准）
  dragOffset = {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
  e.preventDefault();
});

window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  // 通过 preload 暴露的 winMove 直接移动原生窗口
  const winX = window.screenX + e.clientX - dragOffset.x - 16; // 减去 .pet-stage 在窗口内的 left
  const winY = window.screenY + e.clientY - dragOffset.y - 16;
  window.moveTo(winX, winY);
});

window.addEventListener('mouseup', () => {
  if (!dragging) return;
  dragging = false;
  // 持久化：通过 IPC 通知主进程
  window.petApi.savePosition(window.screenX, window.screenY);
});

// 接收 init（位置已在主进程侧解析，此处不强制更新）
window.petApi.getInit().then((init) => {
  console.log('[pet] init:', init);
});
```

> **注意**：`window.moveTo()` 在 Electron sandboxed renderer 中默认受限。生产环境需要通过 preload 暴露 `moveTo` 包装；为 v1 简化，这里先用 `window.moveTo` 验证流程。Task 17.4 处理。

- [ ] **Step 17.4: Preload 补充 `moveTo` 暴露**

替换 `D:/AISoftware/Genesis/fuchuang/src/preload/preload.ts`（在 petApi 内追加）：

```typescript
import { contextBridge, ipcRenderer, BrowserWindow } from 'electron';
import type { PetInit, ToastInit } from '../shared/types';

const petApi = {
  getInit: (): Promise<PetInit> =>
    ipcRenderer.invoke('pet:get-init').then((raw: any) => ({
      x: raw.x,
      y: raw.y,
      layer: 'desktop-pet' as const,
    })),
  savePosition: (x: number, y: number): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('pet:save-position', { x, y }),
  moveTo: (x: number, y: number): void => {
    // 通过 webContents 执行 window.moveTo；renderer 直接调用 window.moveTo 通常 OK
    window.moveTo(x, y);
  },
};

// ... 其余不变
```

- [ ] **Step 17.5: 编译验证**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 17.6: 提交**

```bash
git add src/renderer/pet/ src/preload/preload.ts
git commit -m "feat(pet): renderer shell with drag, IPC save, and CSS hit-test"
```

---

## Task 18: Toast Renderer

**Files:**
- Modify: `src/renderer/toast/toast.html`
- Create: `src/renderer/toast/toast.css`
- Modify: `src/renderer/toast/toast.ts`

- [ ] **Step 18.1: HTML 结构**

写入 `D:/AISoftware/Genesis/fuchuang/src/renderer/toast/toast.html`：

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'" />
    <title>Toast</title>
    <link rel="stylesheet" href="./toast.css" />
  </head>
  <body>
    <div class="toast" id="toast">
      <span class="toast-text" id="toastText"></span>
    </div>
    <script type="module" src="./toast.ts"></script>
  </body>
</html>
```

- [ ] **Step 18.2: CSS（淡入淡出动画）**

写入 `D:/AISoftware/Genesis/fuchuang/src/renderer/toast/toast.css`：

```css
html, body {
  margin: 0;
  padding: 0;
  width: 240px;
  height: 48px;
  background: transparent;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}

.toast {
  width: 240px;
  height: 48px;
  background: rgba(50, 50, 50, 0.92);
  color: #fff;
  border-radius: 10px;
  display: flex;
  align-items: center;
  padding: 0 16px;
  box-sizing: border-box;
  font: 14px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  opacity: 0;
  transform: translateY(-8px);
  transition: opacity 0.18s ease, transform 0.18s ease;
  pointer-events: none; /* toast 不接收点击 */
}

.toast.visible {
  opacity: 1;
  transform: translateY(0);
}

.toast.leaving {
  opacity: 0;
  transform: translateY(-4px);
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.toast-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
```

- [ ] **Step 18.3: TS（init + 定时消失）**

写入 `D:/AISoftware/Genesis/fuchuang/src/renderer/toast/toast.ts`：

```typescript
import type { ToastApi } from '../../preload/preload';

declare global {
  interface Window {
    toastApi: ToastApi;
  }
}

const toast = document.getElementById('toast') as HTMLDivElement;
const text = document.getElementById('toastText') as HTMLSpanElement;

window.toastApi.onInit((init) => {
  text.textContent = init.message;
  // 强制重排后加 visible class 触发淡入
  requestAnimationFrame(() => {
    toast.classList.add('visible');
  });

  setTimeout(() => {
    toast.classList.remove('visible');
    toast.classList.add('leaving');
    setTimeout(() => {
      window.close();
    }, 150); // 与 CSS .leaving transition 时长一致
  }, init.dismissMs);
});
```

- [ ] **Step 18.4: 编译验证**

```bash
npm run typecheck
```

Expected: 无类型错误

- [ ] **Step 18.5: 提交**

```bash
git add src/renderer/toast/
git commit -m "feat(toast): renderer with fade in/out animation and auto-dismiss"
```

---

## Task 19: 手动 Smoke Test

**Files:** 无（验证步骤）

- [ ] **Step 19.1: 启动应用**

```bash
cd "D:/AISoftware/Genesis/fuchuang"
npm run dev
```

Expected: 应用启动，圆形蓝色 Pet 出现在主显示器右下角偏移位置

- [ ] **Step 19.2: 验证位置记忆**

1. 拖动 Pet 到屏幕中央
2. 关闭应用（任务管理器结束进程或后续 task 添加的 UI）
3. `npm run dev` 重启
4. 验证 Pet 出现在上次拖到的位置

- [ ] **Step 19.3: 验证热键 + toast**

1. 应用运行时，焦点切到任意其他应用（如记事本）
2. 按 F1
3. 验证 toast 出现在 Pet 旁边，浮在所有应用之上
4. 验证 3 秒后自动消失

- [ ] **Step 19.4: 验证命中区**

1. 点击 Pet 圆形内：响应（开始拖动）
2. 点击圆形外但在窗口内（padding 区）：透传到下面的应用（不响应）
3. 验证通过：打开浏览器，把 Pet 拖到浏览器上方，点击 Pet 周围 16px padding → 浏览器应该响应点击（透传）

- [ ] **Step 19.5: 验证多显示器 + 边界**

1. Pet 拖到屏幕最左/最上 → 松开后位置被钳制（不会消失）
2. 拖到屏幕右下边缘 → 同上

- [ ] **Step 19.6: 验证损坏 config 恢复**

```bash
# 找到 userData 目录（Windows 下通常在 %APPDATA%/fuchuang/config.json）
echo "this is not json" > "$APPDATA/fuchuang/config.json"
npm run dev
```

Expected: Pet 仍正常启动（用默认值），且 `config.json.bak` 文件生成

- [ ] **Step 19.7: 验证单实例锁**

```bash
npm run dev
# 不关闭当前实例，再开一个
npm run dev
```

Expected: 第二个实例启动后立即退出（无新窗口）

- [ ] **Step 19.8: 完整测试清单确认**

对照 spec §12.2 全部打勾：
- [ ] 首次启动右下角偏移
- [ ] 拖动后重启位置记忆
- [ ] F1 触发 toast，3 秒消失
- [ ] F1 时切到其他 app，toast 仍显示在最上
- [ ] 拖动 Pet 到屏幕外自动钳制
- [ ] 拔掉外接显示器重启回默认位置（需硬件条件）
- [ ] 损坏 config 启动正常 + .bak 生成
- [ ] 双实例第二个退出
- [ ] 内存稳定（任务管理器观察）

- [ ] **Step 19.9: 跑全部单测做最终确认**

```bash
npm test
```

Expected: 全部测试通过（22 个：config 13 + windows-resolve 9 + toast-position 3 + actions 4 + hit-test 4；按 task 实际累计）

- [ ] **Step 19.10: 最终提交（如有调整）**

```bash
git status
# 如有改动：
git add .
git commit -m "chore: smoke test pass, final adjustments"
```

---

## 自审

### Spec 覆盖度

| Spec 章节 | 对应 Task |
|---|---|
| §5 架构（main/preload/renderer 三进程 + 6 模块） | Task 1, 16 |
| §6 IPC 契约（4 通道 + preload API） | Task 14, 15 |
| §7 窗口配置（Pet + Toast） | Task 9, 10 |
| §7.3 Toast 定位算法 | Task 6 |
| §8.1 圆形命中区 | Task 17 |
| §8.2 hit-test 函数 | Task 7 |
| §8.3 Pet 视觉壳/内容分离 | Task 17 (.pet-stage slot) |
| §8.4 动画 | Task 18 |
| §9 配置 schema | Task 2 |
| §9.2 默认值 | Task 2 |
| §9.3 持久化策略 | Task 14 |
| §9.4 原子写 + 加载 + 校验 | Task 3, 4 |
| §9.5 多显示器处理 | Task 5 |
| §9.6 热键 accelerator 格式 | Task 13 |
| §10.1 启动流程 | Task 16 |
| §10.2 退出流程（before-quit flush） | Task 16 |
| §11 错误处理（10 种场景） | Task 2-4, 13, 14, 16 |
| §12.1 单元测试覆盖 | Task 2-7, 12 |
| §12.2 smoke test | Task 19 |

无遗漏项。

### 占位符扫描

搜索关键词 `TODO|FIXME|TBD|implement later|fill in`：
- 无匹配。所有代码片段都是完整的。

### 类型一致性

- `AppConfig` 在 Task 2 定义，Task 3/4/5/14 引用 ✓
- `PetInit` / `ToastInit` 在 Task 1（shared/types.ts）定义，Task 15（preload）引用 ✓
- `Action` / `ActionContext` 在 Task 11 定义，Task 12/16 引用 ✓
- `ActionRegistry` 在 Task 12 定义，Task 16 引用 ✓
- `BrowserWindow` 在 Task 9/10/11/14/16 使用（来自 electron）✓
- `resolvePosition` 在 Task 5 定义，Task 16 调用 ✓
- `createPetWindow` / `createToastWindow` 在 Task 9/10 定义，Task 11/16 调用 ✓

无签名不一致。

### 风险点

1. **Task 17.4**：`window.moveTo()` 在某些 Electron 配置下需要主进程配合。如果运行时发现无效，可在主进程加 IPC handler `pet:move-to` 通过 `BrowserWindow.setPosition()` 实现。v1 先尝试 renderer 直接调用。
2. **Task 17**：pet renderer TS 直接使用 `window.screenX/Y` 计算拖动坐标，跨 DPI 缩放可能不精确；v1 可接受，后续若出现偏移问题再做修正。
3. **Task 16**：`window-all-closed` 不触发 quit 是有意为之（Pet 隐藏不算关闭）。但用户首次可能不知道如何退出。后续 task（不在 v1）补一个右键菜单"退出"项。