import { describe, it, expect } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/main/config';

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

  it('screenshot 热键默认为 Ctrl+Shift+A', () => {
    expect(DEFAULT_CONFIG.screenshot.hotkey).toBe('Ctrl+Shift+A');
  });

  it('model 配置默认为空', () => {
    expect(DEFAULT_CONFIG.model).toEqual({ baseUrl: '', model: '', apiKey: '' });
  });

  it('wechatBot 配置默认为关闭', () => {
    expect(DEFAULT_CONFIG.wechatBot).toEqual({ enabled: false, webhookUrl: '' });
  });

  it('shape 匹配 AppConfig 的所有键', () => {
    expect(Object.keys(DEFAULT_CONFIG).sort()).toEqual(
      ['hotkey', 'model', 'pet', 'position', 'screenshot', 'toast', 'version', 'wechatBot'].sort()
    );
  });
});
