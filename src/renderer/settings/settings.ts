/// <reference types="vite/client" />

interface SettingsData {
  baseUrl: string;
  model: string;
  apiKey: string;
  screenshotHotkey: string;
}

interface SettingsApi {
  load(): Promise<SettingsData>;
  save(data: SettingsData): Promise<void>;
}

declare global {
  interface Window {
    settingsApi: SettingsApi;
  }
}

(async () => {
  const baseUrl = document.getElementById('baseUrl') as HTMLInputElement;
  const model = document.getElementById('model') as HTMLInputElement;
  const apiKey = document.getElementById('apiKey') as HTMLInputElement;
  const hotkey = document.getElementById('hotkey') as HTMLInputElement;
  const btnSave = document.getElementById('btnSave') as HTMLButtonElement;
  const status = document.getElementById('status') as HTMLSpanElement;

  // 加载当前配置
  const data = await window.settingsApi.load();
  baseUrl.value = data.baseUrl || '';
  model.value = data.model || '';
  apiKey.value = data.apiKey || '';
  hotkey.value = data.screenshotHotkey || 'Ctrl+Shift+A';

  // 保存
  btnSave.addEventListener('click', async () => {
    btnSave.disabled = true;
    status.textContent = '保存中...';
    status.style.color = '#aaa';
    try {
      await window.settingsApi.save({
        baseUrl: baseUrl.value.trim(),
        model: model.value.trim(),
        apiKey: apiKey.value.trim(),
        screenshotHotkey: hotkey.value.trim() || 'Ctrl+Shift+A',
      });
      status.textContent = '✓ 已保存';
      status.style.color = '#4caf50';
    } catch (err) {
      status.textContent = '✗ 保存失败';
      status.style.color = '#f44336';
      console.error('[settings] save error:', err);
    }
    btnSave.disabled = false;
  });
})();
