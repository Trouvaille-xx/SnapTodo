import { globalShortcut } from 'electron';

export type HotkeyTrigger = () => void;

export function registerHotkey(accelerator: string, onTrigger: HotkeyTrigger): boolean {
  try {
    const ok = globalShortcut.register(accelerator, onTrigger);
    if (!ok) {
      console.warn(`[hotkey] accelerator '${accelerator}' is already taken`);
    }
    return ok;
  } catch (err) {
    console.error(`[hotkey] failed to register '${accelerator}':`, err);
    return false;
  }
}

export function unregisterAllHotkeys(): void {
  globalShortcut.unregisterAll();
}
