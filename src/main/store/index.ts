import { app } from 'electron';
import { readFile, writeFile, mkdir } from 'fs/promises';
import { unlinkSync, copyFileSync, renameSync } from 'fs';
import { join } from 'path';
import type { CapturedItem, BoardFilter } from '../../shared/types';

export interface DataStore {
  list(filter?: BoardFilter): CapturedItem[];
  get(id: string): CapturedItem | undefined;
  add(item: CapturedItem): void;
  archive(id: string): void;
  unarchive(id: string): void;
  toggleTodo(id: string, todoIndex: number, done: boolean): void;
  remove(id: string): void;
}

export function createDataStore(): DataStore {
  let items: CapturedItem[] = [];

  function dataPath(): string {
    return join(app.getPath('userData'), 'data.json');
  }

  function screenshotsDir(): string {
    return join(app.getPath('userData'), 'screenshots');
  }

  async function load(): Promise<void> {
    try {
      const raw = await readFile(dataPath(), 'utf8');
      items = JSON.parse(raw) as CapturedItem[];
    } catch {
      items = [];
    }
  }

  async function save(): Promise<void> {
    const path = dataPath();
    const tmp = path + '.tmp';
    await mkdir(app.getPath('userData'), { recursive: true });
    await writeFile(tmp, JSON.stringify(items, null, 2), 'utf8');
    try {
      renameSync(tmp, path);
    } catch (e: any) {
      if (e.code === 'EXDEV') {
        copyFileSync(tmp, path);
        unlinkSync(tmp);
      } else {
        throw e;
      }
    }
  }

  // 同步加载（构造函数中调用）
  load().catch((err) => console.error('[store] load error:', err));

  return {
    list(filter?: BoardFilter): CapturedItem[] {
      let result = [...items];

      // 默认不显示已归档
      if (!filter?.showArchived) {
        result = result.filter((i) => !i.archived);
      }

      // 搜索
      if (filter?.search) {
        const q = filter.search.toLowerCase();
        result = result.filter(
          (i) =>
            i.asker.toLowerCase().includes(q) ||
            i.todoItems.some((t) => t.description.toLowerCase().includes(q)),
        );
      }

      // 时间范围
      if (filter?.dateFrom) {
        const from = new Date(filter.dateFrom).getTime();
        result = result.filter((i) => new Date(i.capturedAt).getTime() >= from);
      }
      if (filter?.dateTo) {
        const to = new Date(filter.dateTo).getTime();
        result = result.filter((i) => new Date(i.capturedAt).getTime() <= to);
      }

      // 按时间倒序
      result.sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime());
      return result;
    },

    get(id: string): CapturedItem | undefined {
      return items.find((i) => i.id === id);
    },

    add(item: CapturedItem): void {
      items.push(item);
      save().catch((err) => console.error('[store] save error:', err));
    },

    archive(id: string): void {
      const item = items.find((i) => i.id === id);
      if (item) {
        item.archived = true;
        item.archivedAt = new Date().toISOString();
        save().catch((err) => console.error('[store] save error:', err));
      }
    },

    unarchive(id: string): void {
      const item = items.find((i) => i.id === id);
      if (item) {
        item.archived = false;
        item.archivedAt = undefined;
        save().catch((err) => console.error('[store] save error:', err));
      }
    },

    toggleTodo(id: string, todoIndex: number, done: boolean): void {
      const item = items.find((i) => i.id === id);
      if (item && item.todoItems[todoIndex]) {
        item.todoItems[todoIndex].done = done;
        save().catch((err) => console.error('[store] save error:', err));
      }
    },

    remove(id: string): void {
      items = items.filter((i) => i.id !== id);
      save().catch((err) => console.error('[store] save error:', err));
    },
  };
}
