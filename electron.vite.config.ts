import { resolve } from 'path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'src/shared'),
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'src/shared'),
      },
    },
  },
  renderer: {
    server: {
      port: 5180,
      strictPort: true,
      host: '127.0.0.1',
    },
    build: {
      rollupOptions: {
        input: {
          pet: resolve(__dirname, 'src/renderer/pet/pet.html'),
          toast: resolve(__dirname, 'src/renderer/toast/toast.html'),
          overlay: resolve(__dirname, 'src/renderer/overlay/overlay.html'),
          settings: resolve(__dirname, 'src/renderer/settings/settings.html'),
          board: resolve(__dirname, 'src/renderer/board/board.html'),
          edit: resolve(__dirname, 'src/renderer/edit/edit.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@shared': resolve(__dirname, 'src/shared'),
      },
    },
  },
});
