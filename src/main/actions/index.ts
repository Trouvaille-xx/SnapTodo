import type { Action } from './types';

export interface ActionRegistry {
  register(action: Action): void;
  get(id: string): Action | undefined;
  list(): Action[];
}

export function createActionRegistry(): ActionRegistry {
  const actions = new Map<string, Action>();

  return {
    register(action: Action): void {
      if (actions.has(action.id)) {
        throw new Error(`Action '${action.id}' already registered`);
      }
      actions.set(action.id, action);
    },

    get(id: string): Action | undefined {
      return actions.get(id);
    },

    list(): Action[] {
      return Array.from(actions.values());
    },
  };
}
