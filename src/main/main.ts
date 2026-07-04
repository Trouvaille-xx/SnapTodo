import { app } from 'electron';

app.whenReady().then(() => {
  console.log('[fuchuang] bootstrap placeholder');
  app.quit();
});
