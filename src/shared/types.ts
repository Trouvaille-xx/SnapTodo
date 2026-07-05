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

/** 用户配置的 LLM 模型信息 */
export interface ModelConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
}

/** 从截图提取的单条待办 */
export interface TodoItem {
  description: string;
  done?: boolean;  // 看板里勾选完成
}

/** 一次截图捕获产生的记录 */
export interface CapturedItem {
  id: string;
  capturedAt: string;       // ISO 8601
  screenshotFile: string;   // screenshots/{id}.png
  asker: string;
  todoItems: TodoItem[];
  archived: boolean;
  archivedAt?: string;
}

/** 看板筛选条件 */
export interface BoardFilter {
  search?: string;
  dateFrom?: string;        // ISO date
  dateTo?: string;          // ISO date
  showArchived?: boolean;
}
