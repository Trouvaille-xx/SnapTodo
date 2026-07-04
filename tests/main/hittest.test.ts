import { describe, it, expect } from 'vitest';
import { isPointInVisibleShape } from '../../src/main/windows';

describe('isPointInVisibleShape', () => {
  const cx = 16, cy = 16, r = 16;

  it('圆心在范围内', () => {
    expect(isPointInVisibleShape(cx, cy)).toBe(true);
  });

  it('圆边缘在范围内', () => {
    expect(isPointInVisibleShape(cx + r, cy)).toBe(true);
  });

  it('圆外超出半径', () => {
    expect(isPointInVisibleShape(cx + r + 1, cy)).toBe(false);
  });
});
