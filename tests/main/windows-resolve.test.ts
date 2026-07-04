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
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      if (cx >= 1920) return { workArea: { x: 1920, y: 0, width: 2560, height: 1400 } };
      return { workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
    },
  },
}));

import { resolvePosition, defaultBottomRightOffset, clamp, calculateToastPosition } from '../../src/main/windows';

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

describe('calculateToastPosition', () => {
  const petBounds = { x: 500, y: 500, width: 64, height: 64 };
  const toastSize = { width: 200, height: 48 };
  const screenWorkArea = { x: 0, y: 0, width: 1920, height: 1040 };

  it('默认在 Pet 右侧 8px', () => {
    const pos = calculateToastPosition(petBounds, toastSize, screenWorkArea);
    expect(pos).toEqual({ x: 500 + 64 + 8, y: 500 + 8 });  // pet.x + pet.width + 8, pet.y + (64-48)/2 offset
  });

  it('右侧放不下时翻转左侧 8px', () => {
    // 把 pet 放到快超出右边界的地方
    const rightPet = { x: 1900, y: 500, width: 64, height: 64 };
    const pos = calculateToastPosition(rightPet, toastSize, screenWorkArea);
    expect(pos.x).toBe(1900 - 200 - 8);  // pet.x - toastWidth - 8
  });

  it('两侧都放不下时放到下方 8px', () => {
    // pet 在狭窄区域（宽度 < toast 宽度 + 2*8 + pet.width）
    const narrowArea = { x: 0, y: 0, width: 200, height: 1040 };
    const petCenter = { x: 60, y: 500, width: 64, height: 64 };
    const pos = calculateToastPosition(petCenter, toastSize, narrowArea);
    expect(pos.y).toBe(500 + 64 + 8);  // pet.y + pet.height + 8
  });

  it('不超出屏幕右边界', () => {
    const rightPet = { x: 1800, y: 500, width: 64, height: 64 };
    const pos = calculateToastPosition(rightPet, toastSize, screenWorkArea);
    expect(pos.x + 200).toBeLessThanOrEqual(screenWorkArea.x + screenWorkArea.width);
  });

  it('纵向居中于 Pet', () => {
    const tallPet = { x: 500, y: 500, width: 64, height: 100 };
    const pos = calculateToastPosition(tallPet, toastSize, screenWorkArea);
    expect(pos.y).toBe(500 + (100 - 48) / 2);
  });
});
