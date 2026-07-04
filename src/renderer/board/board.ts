/// <reference types="vite/client" />

interface CapturedItem {
  id: string;
  capturedAt: string;
  screenshotFile: string;
  asker: string;
  todoItems: { description: string }[];
  archived: boolean;
  archivedAt?: string;
}

interface BoardFilter {
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  showArchived?: boolean;
}

interface BoardApi {
  list(filter?: BoardFilter): Promise<CapturedItem[]>;
  archive(id: string): Promise<void>;
  unarchive(id: string): Promise<void>;
}

declare global {
  interface Window {
    boardApi: BoardApi;
  }
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

(async () => {
  const searchInput = document.getElementById('searchInput') as HTMLInputElement;
  const dateFrom = document.getElementById('dateFrom') as HTMLInputElement;
  const dateTo = document.getElementById('dateTo') as HTMLInputElement;
  const showArchived = document.getElementById('showArchived') as HTMLInputElement;
  const btnRefresh = document.getElementById('btnRefresh') as HTMLButtonElement;
  const listEl = document.getElementById('list') as HTMLDivElement;

  async function render(): Promise<void> {
    const filter: BoardFilter = {};
    const search = searchInput.value.trim();
    if (search) filter.search = search;
    if (dateFrom.value) filter.dateFrom = dateFrom.value;
    if (dateTo.value) filter.dateTo = dateTo.value;
    if (showArchived.checked) filter.showArchived = true;

    const items = await window.boardApi.list(filter);

    if (items.length === 0) {
      listEl.innerHTML = '<div class="empty">暂无待办事项</div>';
      return;
    }

    listEl.innerHTML = items
      .map(
        (item) => `
      <div class="card ${item.archived ? 'archived' : ''}">
        <div class="card-header">
          <div class="card-meta">
            📅 ${formatDate(item.capturedAt)} &nbsp;·&nbsp; 👤 <span class="asker">${escHtml(item.asker)}</span>
          </div>
          <div class="card-actions">
            <button class="btn-screenshot" data-id="${item.id}">🖼 截图</button>
            ${item.archived
              ? `<button class="btn-unarchive" data-id="${item.id}">📌 取消归档</button>`
              : `<button class="btn-archive" data-id="${item.id}">📌 归档</button>`
            }
          </div>
        </div>
        <ul class="todo-list">
          ${item.todoItems.map((t) => `<li class="todo-item">${escHtml(t.description)}</li>`).join('')}
        </ul>
      </div>
    `,
      )
      .join('');

    // 绑定归档/取消归档事件
    listEl.querySelectorAll('.btn-archive').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.boardApi.archive(btn.getAttribute('data-id')!);
        render();
      });
    });
    listEl.querySelectorAll('.btn-unarchive').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.boardApi.unarchive(btn.getAttribute('data-id')!);
        render();
      });
    });
  }

  function escHtml(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ── 事件绑定 ──────────────────────────────
  const debounce = <T extends (...args: unknown[]) => void>(fn: T, ms: number) => {
    let timer: ReturnType<typeof setTimeout>;
    return (...args: Parameters<T>) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  };

  searchInput.addEventListener('input', debounce(render, 300));
  dateFrom.addEventListener('change', render);
  dateTo.addEventListener('change', render);
  showArchived.addEventListener('change', render);
  btnRefresh.addEventListener('click', render);

  render();
})();
