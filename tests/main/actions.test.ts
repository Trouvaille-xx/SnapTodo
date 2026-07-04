import { describe, it, expect } from 'vitest';
import { createActionRegistry } from '../../src/main/actions/index';

describe('createActionRegistry', () => {
  it('初始状态为空', () => {
    const registry = createActionRegistry();
    expect(registry.list()).toEqual([]);
  });

  it('注册一个动作后可列出', () => {
    const registry = createActionRegistry();
    const action = { id: 'test', label: 'Test', execute: () => {} };
    registry.register(action);
    expect(registry.list()).toHaveLength(1);
    expect(registry.list()[0].id).toBe('test');
  });

  it('按 id 获取动作', () => {
    const registry = createActionRegistry();
    const action = { id: 'test', label: 'Test', execute: () => {} };
    registry.register(action);
    expect(registry.get('test')).toBe(action);
  });

  it('不存在的 id 返回 undefined', () => {
    const registry = createActionRegistry();
    expect(registry.get('nonexistent')).toBeUndefined();
  });

  it('重复注册同一 id 抛出错误', () => {
    const registry = createActionRegistry();
    const action = { id: 'test', label: 'Test', execute: () => {} };
    registry.register(action);
    expect(() => registry.register(action)).toThrow('already registered');
  });
});
