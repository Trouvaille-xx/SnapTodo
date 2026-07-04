import { BrowserWindow } from 'electron';

export type WindowLayer = 'desktop-pet' | 'floating';

export function setLayerDesktopPet(win: BrowserWindow): void {
  win.setAlwaysOnTop(true, 'screen-saver');
}

export function setLayerFloating(win: BrowserWindow): void {
  win.setAlwaysOnTop(true, 'floating');
}
