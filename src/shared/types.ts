export interface PetInit {
  x: number;
  y: number;
  layer: 'desktop-pet' | 'floating';
}

export interface ToastInit {
  message: string;
  dismissMs: number;
  anchor: { x: number; y: number };
}
