# 桌面浮窗宠物（floating-pet）设计文档

| 项 | 值 |
|---|---|
| 项目代号 | `fuchuang` |
| 状态 | 设计已批准，待实施 |
| 文档日期 | 2026-07-04 |
| 技术栈 | Electron + TypeScript |
| 目标平台 | Windows 11（macOS / Linux 兼容不在 v1 范围，但代码不引入平台专属依赖） |

---

## 1. 概述

构建一个 Electron 桌面应用，对外表现是一只 32×32 圆形图标"宠物"，常驻在桌面壁纸之上、普通应用窗口之下；用户按下全局热键（F1，默认，可在配置中改）时，在宠物旁边弹出一条轻量 toast 提示，3 秒后自动消失。宠物可拖动，位置跨重启记住。v1 阶段窗口内不填实际业务内容，热键只触发一条示例 toast，用于验证整条链路。

## 2. 目标

- 浮窗在视觉与行为上贴合"桌面宠物"语义：不抢焦点、不进任务栏、可见区域响应点击、透明区域透传点击。
- 热键触发的 toast 浮在所有应用之上，便于用户在不打断当前工作的前提下接收提示。
- 浮窗的位置在重启后保持；首次启动落到主显示器右下角偏移位置。
- 架构清晰：高内聚、低耦合，支撑自然拓展点（宠物视觉、动作注册、Toast 类型、设置 UI 等）。

## 3. 非目标（v1 不做）

- 多语言 i18n（v1 文案硬编码中文即可）。
- 设置 UI 窗口（仅手动编辑 `config.json`；settings 窗口是已规划的拓展点）。
- 多宠物实例。
- 实际业务功能（截图、OCR、语音等）——热键只触发占位 toast。
- macOS / Linux 平台验证（代码保持跨平台写法，但不主动测试）。
- 自动随系统启动（YAGNI）。
- 主题切换、动效细节打磨。
- 单测覆盖率门槛、E2E 自动化、CI/CD。

## 4. 设计原则

### 4.1 高内聚、低耦合

- 每个模块一个文件，一个文件一个职责。
- 模块间通过**类型 / 接口**通信，不互相持有对方的内部状态。
- 主进程对渲染进程的内容**无知**：`createPetWindow()` 不关心 Pet 内部渲染了什么，`createToastWindow()` 不关心 toast 内部如何消失。
- 渲染进程的"壳"与"内容"分离（见 §8.3 拓展点）。

### 4.2 在产品自然需要拓展的地方预留拓展点

| 拓展点 | v1 实现 | 拓展方式 |
|---|---|---|
| 宠物视觉 | CSS 圆 | `.pet-stage` slot 内替换 HTML/Canvas/SVG/Web Component |
| 热键→动作 | 单一映射：`F1 → sampleToast` | `actions/` 目录 + `ActionRegistry`，加新动作 = 新建文件 + 注册一行 |
| Toast 类型 | 仅 `text` | `ToastSpec` 是 data-driven，加字段即可支持 image / progress / actions |
| 多热键 | 单条注册 | `hotkey.ts` 注册逻辑基于数组，加一条 = 加一项 |
| 存储 schema | `{ position, hotkey, ... }` | config.ts 只读写 JSON 字段，加字段 = 加默认值与类型 |
| 层级策略 | screen-saver | `layer.ts` 封装 z-order 操作，换实现只改一个文件 |
| 设置 UI | 无（手编 config.json） | 预留 IPC `open-settings` + `createSettingsWindow()`，renderer 后期只多一个文件 |

**不引入**插件系统、消息总线、依赖注入容器等过度抽象。

---

## 5. 架构

### 5.1 进程模型

```
┌─────────────────────────────────────────────────────────────┐
│                     Main 进程 (Node)                          │
│  main.ts ── 生命周期、IPC 路由、模块串接                       │
│    ├─ windows.ts  ── Pet/Toast 窗口工厂                       │
│    ├─ hotkey.ts   ── globalShortcut 注册与失效回退             │
│    ├─ config.ts   ── JSON 读写（原子写、合并默认值）           │
│    ├─ layer.ts    ── z-order 切换封装                         │
│    ├─ actions/    ── 动作注册中心                             │
│    └─ ipc.ts      ── IPC handler 入口                        │
└──────────────────────────┬──────────────────────────────────┘
                           │ contextBridge IPC
┌──────────────────────────┴──────────────────────────────────┐
│                   Preload (preload.ts)                        │
│  暴露安全 API: petApi.* / toastApi.*                          │
└─────┬────────────────────────────────────────────┬──────────┘
      │                                            │
┌─────┴──────────────────┐            ┌────────────┴─────────┐
│ Renderer: Pet 窗口     │            │ Renderer: Toast 窗口 │
│  64×64 透明 圆形        │            │  动态尺寸 透明          │
│  渲染圆形 + 拖动        │            │  渲染单条文本           │
│  screen-saver 层级     │            │  floating 层级         │
└────────────────────────┘            └──────────────────────┘
```

### 5.2 目录结构

```
fuchuang/
├── package.json
├── tsconfig.json
├── electron.vite.config.ts (或 electron-builder 配置)
├── src/
│   ├── main/
│   │   ├── main.ts                  入口、生命周期
│   │   ├── windows.ts               Pet/Toast 窗口工厂 + 定位算法
│   │   ├── hotkey.ts                全局热键注册
│   │   ├── config.ts                JSON 读写
│   │   ├── layer.ts                 z-order 封装
│   │   ├── ipc.ts                   IPC handler 入口
│   │   └── actions/
│   │       ├── types.ts             Action 接口
│   │       ├── sampleToast.ts       v1 唯一的动作
│   │       └── index.ts             registerAllActions()
│   ├── preload/
│   │   └── preload.ts               contextBridge
│   └── renderer/
│       ├── pet/
│       │   ├── pet.html
│       │   ├── pet.ts
│       │   └── pet.css
│       └── toast/
│           ├── toast.html
│           ├── toast.ts
│           └── toast.css
├── assets/                          图标等
└── docs/
    └── superpowers/
        └── specs/
            └── 2026-07-04-floating-pet-design.md
```

### 5.3 模块依赖关系

```
                ┌──────────────┐
                │   main.ts    │ 入口、生命周期
                └──────┬───────┘
       ┌───────────────┼────────────────┐
       ▼               ▼                ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│  config.ts  │ │  windows.ts │ │  hotkey.ts  │
│  纯逻辑      │ │  纯逻辑      │ │  调 electron │
│  可单测      │ │  可单测      │ │  手测        │
└──────┬──────┘ └──────┬──────┘ └──────┬──────┘
       │               │               │
       └───────┬───────┴───────┬───────┘
               ▼               ▼
        ┌──────────┐    ┌──────────────┐
        │ layer.ts │    │ actions/     │
        └──────────┘    └──────────────┘
                │
                ▼
         ┌──────────────────────────────┐
         │ electron (BrowserWindow /    │
         │  globalShortcut / screen)    │
         └──────────────────────────────┘
                              ▲
                              │ contextBridge IPC
                              │
         ┌────────────────────┴────────────────┐
         ▼                                     ▼
   ┌──────────────┐                    ┌──────────────┐
   │ Pet renderer │                    │ Toast renderer│
   │ (shell +     │                    │ (auto-dismiss)│
   │  .pet-stage) │                    └──────────────┘
   └──────────────┘
```

---

## 6. IPC 契约

**Pet 窗口（双向）**

| 方向 | 通道 | 时机 | Payload |
|---|---|---|---|
| M → R | `pet:init` | 窗口加载完成 | `{ x: number, y: number, layer: 'desktop-pet' }` |
| R → M | `pet:position-changed` | 拖动结束（debounce 500ms） | `{ x: number, y: number }` |
| M → R | `pet:layer-changed` | 未来支持热键召唤 Pet 本身 | `{ layer: 'desktop-pet' \| 'floating' }` |

**Toast 窗口（单向）**

| 方向 | 通道 | 时机 | Payload |
|---|---|---|---|
| M → R | `toast:init` | 窗口加载完成 | `{ message: string, dismissMs: number, anchor: { x: number, y: number } }` |

**Preload 暴露 API**

```ts
// petApi
petApi.onInit(cb: (init: PetInit) => void): void
petApi.savePosition(x: number, y: number): void

// toastApi
toastApi.getInit(): Promise<ToastInit>  // 一次性读取
```

> Renderer 端不暴露 `ipcRenderer` 原生对象，所有通信走类型化 API。

---

## 7. 窗口配置

### 7.1 Pet 窗口

```ts
new BrowserWindow({
  width: 64,                    // 32×32 可见 + 16px 透明 padding
  height: 64,
  transparent: true,            // 透明像素自动透传点击
  frame: false,
  resizable: false,
  movable: false,               // 禁用 OS 拖动，自己接管
  minimizable: false,
  maximizable: false,
  skipTaskbar: true,
  focusable: false,             // 关键：不抢焦点
  hasShadow: false,
  alwaysOnTop: true,
  level: 'screen-saver',        // 在 normal 窗口之下
  webPreferences: {
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    preload: path.join(__dirname, '../preload/preload.js'),
  },
});
```

### 7.2 Toast 窗口

```ts
new BrowserWindow({
  width: toastWidth,            // 动态
  height: 48,
  transparent: true,
  frame: false,
  resizable: false,
  skipTaskbar: true,
  focusable: false,
  hasShadow: false,
  alwaysOnTop: true,
  level: 'floating',            // 在 normal 窗口之上
  show: false,                  // 加载完再 show，配合淡入
  webPreferences: { /* 同 Pet */ },
});
```

### 7.3 Toast 定位算法

由 `windows.ts::createToastWindow(parentBounds, message, durationMs)` 内部完成：

1. 默认：Pet 右侧 8px，纵向居中。
2. 若右侧放不下（超出当前显示器工作区右边界）：翻转至 Pet 左侧 8px。
3. 若左侧也放不下：放到 Pet 正下方 8px。
4. 屏幕边缘留 16px 安全距离。
5. 整体坐标基于 `screen.getDisplayMatching(rect).workArea` 计算，避开任务栏。

---

## 8. 命中区与动画

### 8.1 圆形命中区（两层机制叠加）

```html
<div class="pet">                          <!-- 64×64，pointer-events: none -->
  <div class="pet-stage">                  <!-- 32×32 圆形，pointer-events: auto -->
    <!-- 视觉内容 -->
  </div>
</div>
```

```css
.pet { pointer-events: none; }
.pet-stage {
  pointer-events: auto;
  width: 32px; height: 32px;
  border-radius: 50%;
  background: #4A90E2;
}
```

- **OS 层**：`transparent: true` 让透明像素（圆外的 padding）天然透传点击。
- **CSS 层**：父容器 `none` + 子容器 `auto`，杜绝 padding 误捕获。

### 8.2 命中检测拓展位

```ts
// pet.ts
function isPointInVisibleShape(localX: number, localY: number): boolean {
  // v1: 硬编码圆形
  const cx = 16, cy = 16, r = 16;
  return (localX - cx) ** 2 + (localY - cy) ** 2 <= r * r;
  // 未来: SVG path hit test / canvas mask
}
```

未来切到非圆形视觉时，使用此函数配合 `setIgnoreMouseEvents(shouldCapture)`。

### 8.3 拓展点：Pet 视觉与壳分离

```
Pet 窗口（永远不变的部分）
├─ 透明背景 + screen-saver 层级
├─ 拖动逻辑
├─ 命中区检测
├─ 位置持久化
└─ .pet-stage  ← 唯一可替换的视觉 slot
       └─ 任意 HTML/Canvas/SVG/Web Component
```

`.pet-stage` 是 64×64（含 16px padding）的容器，内部可放置：

| 想要的效果 | 内部放置 |
|---|---|
| 默认圆形（占位） | CSS 圆 |
| 图标 | `<img src="./assets/icon.png" />` |
| 自绘 SVG | 内联 `<svg>` |
| 帧动画 / Sprite | `<canvas>` + requestAnimationFrame |
| Live2D / Lottie | SDK 渲染到 canvas |
| 二次元桌宠 | canvas + 动画状态机 + 鼠标交互监听 |

主进程、IPC、其他模块不需要任何改动。

### 8.4 动画

| 元素 | 入场 | 持续 | 退场 |
|---|---|---|---|
| Pet | 无（启动即显示） | 永久 | 关闭时直接销毁 |
| Toast | opacity 0→1 + translateY -8px→0，180ms | `dismissMs`（默认 3000） | opacity 1→0 + translateY 0→-4px，150ms，结束后 `window.close()` |

Toast 渲染进程管理动画生命周期，main 只负责"创建窗口 + 注入 init payload"。动画用 CSS transition。

---

## 9. 配置存储

### 9.1 Schema

```ts
interface AppConfig {
  version: 1;                                 // 用于未来 migration
  position: {
    x: number;                                // 工作区坐标
    y: number;
    displayId: number;                        // 多显示器锁定；-1 = 未设置
  };
  hotkey: string;                             // Electron accelerator
  pet: {
    size: { width: 64; height: 64 };
  };
  toast: {
    defaultDurationMs: 3000;
  };
}
```

### 9.2 默认值

```ts
const DEFAULT_CONFIG: AppConfig = {
  version: 1,
  position: { x: -1, y: -1, displayId: -1 },   // -1 = 用默认右下角偏移
  hotkey: 'F1',
  pet: { size: { width: 64, height: 64 } },
  toast: { defaultDurationMs: 3000 },
};
```

### 9.3 持久化策略

| 时机 | 动作 | 频率控制 |
|---|---|---|
| Pet 拖动结束（mouseup） | 写 `position` | debounce 500ms |
| 热键变更（未来 settings UI） | 写 `hotkey` | 立即 |
| App `before-quit` | 强制 flush pending 写 | 一次性 |
| 启动 | 读 + 校验 + 合并默认值 | 一次性 |

**原子写**：

```ts
async function writeConfig(cfg: AppConfig): Promise<void> {
  const tmp = configPath + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(cfg, null, 2));
  await fs.rename(tmp, configPath);
}
```

### 9.4 加载与校验

```ts
async function loadConfig(): Promise<AppConfig> {
  try {
    const raw = await fs.readFile(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    return mergeWithDefaults(parsed);
  } catch (e) {
    if (e.code !== 'ENOENT') {
      console.warn('[config] failed to parse, backing up:', e);
      await fs.rename(configPath, configPath + '.bak').catch(() => {});
    }
    return DEFAULT_CONFIG;
  }
}
```

`mergeWithDefaults`：缺字段补默认值，类型不匹配丢弃该项（不抛错，保证启动）。

### 9.5 多显示器处理

```ts
// 默认右下角偏移：相对主显示器 workArea 右下角内缩 (32, 48) 像素
function defaultBottomRightOffset(): { x: number; y: number } {
  const primary = screen.getPrimaryDisplay();
  const { workArea } = primary;
  return {
    x: workArea.x + workArea.width - 64 - 32,
    y: workArea.y + workArea.height - 64 - 48,
  };
}

function resolvePosition(cfg: AppConfig): { x: number; y: number } {
  if (cfg.position.displayId === -1) return defaultBottomRightOffset();

  const display = screen.getAllDisplays().find(d => d.id === cfg.position.displayId);
  if (!display) return defaultBottomRightOffset();

  const { workArea } = display;
  const x = clamp(cfg.position.x, workArea.x + 16, workArea.x + workArea.width - 80);
  const y = clamp(cfg.position.y, workArea.y + 16, workArea.y + workArea.height - 80);
  return { x, y };
}
```

### 9.6 热键存储格式

使用 Electron accelerator 字符串（与 `globalShortcut.register()` 接受的格式一致）：
- `'F1'`、`'F2'`、`'CommandOrControl+Shift+A'`、`'Alt+Space'`。
- 不存自定义字符串，避免 Electron 解析失败。
- v1 无 settings UI，但 config 已存为 accelerator，下次启动自动应用。

---

## 10. 启动 / 退出流程

### 10.1 启动

```ts
app.whenReady().then(async () => {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  app.on('second-instance', () => { /* 忽略 */ });

  const cfg = await config.loadConfig();
  const position = windows.resolvePosition(cfg);
  const pet = windows.createPetWindow({ ...cfg.pet.size, position });

  pet.webContents.once('did-finish-load', () => {
    pet.webContents.send('pet:init', {
      x: position.x, y: position.y, layer: 'desktop-pet',
    });
  });

  hotkey.registerHotkey(cfg.hotkey, () => {
    if (!pet.isDestroyed()) {
      windows.createToastWindow(pet.getBounds(), '（示例）助手提示语，3 秒后自动消失', cfg.toast.defaultDurationMs);
    }
  });

  pet.webContents.on('render-process-gone', (_, details) => {
    console.error('[pet] renderer gone:', details);
    // v1: 仅 log；后续可加重建逻辑
  });
});
```

### 10.2 退出

```ts
let isQuitting = false;
app.on('before-quit', async (e) => {
  if (!isQuitting) {
    e.preventDefault();
    isQuitting = true;
    await config.flush();
    app.quit();
  }
});
```

拦截一次 `before-quit` 用于 flush pending 写。

---

## 11. 错误处理矩阵

| 失败场景 | 检测点 | 恢复策略 | 用户感知 |
|---|---|---|---|
| Config 文件不存在 | `readFile` ENOENT | 用默认值 | 首次启动正常 |
| Config 解析失败 | `JSON.parse` throw | 备份 `.bak` + 用默认值 | 下次启动正常，无数据丢失 |
| Config 字段缺失/类型错 | 校验 | 合并默认值 | 无感知 |
| 热键被占用 | `globalShortcut.register()` 返回 false | console.error + 不注册（功能降级） | v1 无 UI 提示 |
| 无效 accelerator 字符串 | 注册抛异常 | 同上 | 同上 |
| Pet 位置超出当前显示器 | `getDisplayMatching` 返回 null | 回退默认右下角 | 无感知 |
| 显示器拔除 | `displayId` 在 `getAllDisplays()` 找不到 | 回退默认位置 | 无感知 |
| Renderer 进程崩溃 | `render-process-gone` 事件 | v1 仅 log，不自动重建；用户手动重启应用 | Pet 消失，需重启 App |
| 应用二次启动 | `requestSingleInstanceLock()` 返回 false | 直接 `app.quit()` | 第二次启动无效果 |
| IPC 畸形 payload | 入口处 schema 校验 | log + ignore | 无感知 |
| 写 Config 失败 | `fs.writeFile` throw | log + 下次拖动再试 | 无感知 |

**统一原则**：任何错误都不阻塞启动，不弹 modal 阻塞用户。降级运行 + log + 等下次机会修复。

---

## 12. 测试策略

### 12.1 单元测试（vitest）

| 模块 | 测试点 |
|---|---|
| `config.ts` | 缺字段补默认值、字段类型错丢弃、损坏文件备份、原子写 |
| `windows.ts` 定位算法 | 右/左/下三种 fallback、超屏幕钳制 |
| `isPointInVisibleShape` | 圆心/边缘/外部三个 case |
| `ToastSpec` schema | 各种字段组合合法/非法 |

### 12.2 手动 smoke test 清单

- [ ] 首次启动：Pet 出现在右下角偏移位置
- [ ] 拖动 Pet → 重启 → 位置记住
- [ ] 按 F1 → toast 出现 → 3s 自动消失
- [ ] 按 F1 后立即切到另一个 app → toast 仍显示在 app 之上
- [ ] 拖动 Pet 到屏幕外 → 松开后自动回钳到工作区
- [ ] 拔掉外接显示器 → 重启 → Pet 回到默认位置（不崩溃）
- [ ] 手动破坏 config.json（写 `not json`）→ 启动 → `.bak` 文件生成 + 默认值生效
- [ ] 启动两个实例 → 第二个立即退出
- [ ] 长时间挂着 → 内存稳定

### 12.3 不引入

- Spectron / Playwright for Electron（v1 手测足够）
- CI/CD 配置
- 覆盖率门槛

---

## 13. 拓展点（汇总）

§4.2 已列出全部拓展点，此处汇总作为单一参考：

1. **Pet 视觉**：替换 `.pet-stage` 内部内容（§8.3）。
2. **热键→动作**：在 `actions/` 新增文件并注册（§5.2）。
3. **Toast 类型**：扩展 `ToastSpec` 类型并相应更新 toast renderer。
4. **多热键**：在 actions 注册时附带不同 accelerator。
5. **存储 schema**：扩展 `AppConfig` 与默认值。
6. **层级策略**：替换 `layer.ts` 实现。
7. **设置 UI**：新增 `createSettingsWindow()` + 唤起 IPC。

---

## 14. 开放问题

无（v1 范围内需求与边界全部已明确）。

---

## 15. 变更记录

| 日期 | 变更 |
|---|---|
| 2026-07-04 | 初稿 |