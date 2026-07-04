/// <reference types="vite/client" />

interface ToastApi {
  getInit(): Promise<{ message: string; dismissMs: number; anchor: { x: number; y: number } }>;
}

declare global {
  interface Window {
    toastApi: ToastApi;
  }
}

(async () => {
  const init = await window.toastApi.getInit();
  const toastEl = document.getElementById('toast')!;
  toastEl.textContent = init.message;

  setTimeout(() => {
    toastEl.classList.add('toast-out');
    toastEl.addEventListener('animationend', () => {
      window.close();
    }, { once: true });
  }, init.dismissMs);
})();
