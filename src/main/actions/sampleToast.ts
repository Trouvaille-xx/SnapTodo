import type { Action } from './types';

export function createSampleToastAction(toastFn: (message: string) => void): Action {
  return {
    id: 'sample-toast',
    label: '发送示例提示',
    execute: () => {
      toastFn('（示例）助手提示语，3 秒后自动消失');
    },
  };
}
