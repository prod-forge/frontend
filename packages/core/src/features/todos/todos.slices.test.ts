import { configureStore } from '@reduxjs/toolkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TodosResponse } from '../../interfaces/todos';
import type { Todo, TodoFilters, TodosState } from './todos.types';

import {
  addTodo,
  deleteTodo,
  fetchMoreTodos,
  fetchTodoById,
  fetchTodos,
  setLimit,
  setOffset,
  setOrder,
  setSortBy,
  todosReducer,
  toggleTodo,
  updateFilters,
  updateTodo,
} from './todos.slices';

vi.mock('../../api/todos.api', () => ({
  todosApi: {
    create: vi.fn(),
    delete: vi.fn(),
    getAll: vi.fn(),
    getOne: vi.fn(),
    update: vi.fn(),
  },
}));

import { todosApi } from '../../api/todos.api';
import { logout } from '../auth/auth.slices';

const todoA: Todo = { completed: false, description: 'desc-a', id: 'a', title: 'Apple' };
const todoB: Todo = { completed: true, description: 'desc-b', id: 'b', title: 'Banana' };

const defaultFilters: TodoFilters = { limit: 10, offset: 0, order: 'asc', query: '', sortBy: 'title' };

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export const makeTodosStore = (preloadedItems: Todo[] = [], total = 0, completed = 0) =>
  configureStore({
    preloadedState: {
      todos: {
        _pendingDeletes: {},
        _pendingUpdates: {},
        completed,
        currentTodo: null,
        currentTodoStatus: 'idle',
        filters: { limit: 10, offset: 0, order: 'asc', query: '', sortBy: 'title' } as TodoFilters,
        items: preloadedItems,
        nextOffset: preloadedItems.length,
        status: 'idle',
        total,
      } satisfies TodosState,
    },
    reducer: { todos: todosReducer },
  });

beforeEach(() => {
  vi.resetAllMocks();
});

describe('todos slice — initial state', () => {
  describe('positive cases', () => {
    it('starts with empty items and idle status', () => {
      const store = makeTodosStore();
      const state = store.getState().todos;

      expect(state.items).toEqual([]);
      expect(state.status).toBe('idle');
      expect(state.total).toBe(0);
    });

    it('has the expected default filters', () => {
      const store = makeTodosStore();

      expect(store.getState().todos.filters).toEqual({
        limit: 10,
        offset: 0,
        order: 'asc',
        query: '',
        sortBy: 'title',
      });
    });
  });
});

describe('todos slice — fetchTodos', () => {
  const response: TodosResponse = {
    data: [todoA, todoB],
    meta: { completed: 0, limit: 10, offset: 0, total: 2 },
  };

  describe('negative cases', () => {
    it('sets status to error when rejected', async () => {
      vi.mocked(todosApi.getAll).mockRejectedValueOnce(new Error('Network error'));
      const store = makeTodosStore();

      await store.dispatch(fetchTodos(defaultFilters));

      expect(store.getState().todos.status).toBe('error');
    });

    it('keeps the latest request when two resolve in reverse order', async () => {
      let resolveFirst: (value: TodosResponse) => void = () => undefined;
      vi.mocked(todosApi.getAll)
        .mockReturnValueOnce(
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
        )
        .mockResolvedValueOnce({ data: [todoB], meta: { completed: 1, limit: 10, offset: 0, total: 1 } });
      const store = makeTodosStore();

      const first = store.dispatch(fetchTodos({ ...defaultFilters, query: 'a' }));
      await store.dispatch(fetchTodos({ ...defaultFilters, query: 'ab' }));
      resolveFirst({ data: [todoA, todoB], meta: { completed: 1, limit: 10, offset: 0, total: 2 } });
      await first;

      const state = store.getState().todos;
      expect(state.items).toEqual([todoB]);
      expect(state.total).toBe(1);
      expect(state.status).toBe('idle');
    });

    it('ignores an error from an older request', async () => {
      let rejectFirst: (reason: Error) => void = () => undefined;
      vi.mocked(todosApi.getAll)
        .mockReturnValueOnce(
          new Promise((_resolve, reject) => {
            rejectFirst = reject;
          }),
        )
        .mockResolvedValueOnce(response);
      const store = makeTodosStore();

      const first = store.dispatch(fetchTodos(defaultFilters));
      await store.dispatch(fetchTodos(defaultFilters));
      rejectFirst(new Error('Network error'));
      await first;

      expect(store.getState().todos.status).toBe('idle');
    });

    it('ignores a response to a request started before logout', async () => {
      let resolveFirst: (value: TodosResponse) => void = () => undefined;
      vi.mocked(todosApi.getAll).mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
      );
      const store = makeTodosStore();

      const pending = store.dispatch(fetchTodos(defaultFilters));
      store.dispatch(logout());
      resolveFirst(response);
      await pending;

      expect(store.getState().todos.items).toEqual([]);
      expect(store.getState().todos.total).toBe(0);
    });
  });

  describe('positive cases', () => {
    it('sets status to loading on pending', () => {
      vi.mocked(todosApi.getAll).mockReturnValueOnce(
        new Promise(() => {
          return;
        }),
      );
      const store = makeTodosStore();

      void store.dispatch(fetchTodos(defaultFilters));

      expect(store.getState().todos.status).toBe('loading');
    });

    it('populates items and total on fulfilled', async () => {
      vi.mocked(todosApi.getAll).mockResolvedValueOnce(response);
      const store = makeTodosStore();

      await store.dispatch(fetchTodos(defaultFilters));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoA, todoB]);
      expect(state.total).toBe(2);
      expect(state.status).toBe('idle');
    });

    it('takes the completed count from meta, not from the loaded page', async () => {
      vi.mocked(todosApi.getAll).mockResolvedValueOnce({
        data: [todoA, todoB],
        meta: { completed: 30, limit: 10, offset: 0, total: 47 },
      });
      const store = makeTodosStore();

      await store.dispatch(fetchTodos(defaultFilters));

      expect(store.getState().todos.completed).toBe(30);
    });

    it('sets nextOffset to the end of the loaded page', async () => {
      vi.mocked(todosApi.getAll).mockResolvedValueOnce({
        data: [todoA, todoB],
        meta: { completed: 0, limit: 10, offset: 4, total: 9 },
      });
      const store = makeTodosStore();

      await store.dispatch(fetchTodos({ ...defaultFilters, offset: 4 }));

      expect(store.getState().todos.nextOffset).toBe(6);
    });
  });
});

describe('todos slice — fetchMoreTodos', () => {
  const todoC: Todo = { completed: false, description: 'desc-c', id: 'c', title: 'Cherry' };
  const nextPage: TodosResponse = {
    data: [todoB, todoC],
    meta: { completed: 0, limit: 10, offset: 1, total: 3 },
  };

  describe('negative cases', () => {
    const page = { ...defaultFilters, offset: 1 };
    const lateResponses = [
      ['success', fetchMoreTodos.fulfilled(nextPage, 'page', page)],
      ['failure', fetchMoreTodos.rejected(new Error('Network error'), 'page', page)],
    ] as const;

    it.each(lateResponses)('ignores a late page %s after a new search', (_, action) => {
      const store = makeTodosStore([todoA], 3);
      store.dispatch(fetchMoreTodos.pending('page', page));
      store.dispatch(fetchTodos.pending('search', { ...defaultFilters, query: 'banana' }));
      const searching = store.getState().todos;

      store.dispatch(action);

      expect(store.getState().todos).toBe(searching);
    });

    it.each(lateResponses)('ignores a late page %s after logout', (_, action) => {
      const store = makeTodosStore([todoA], 3);
      store.dispatch(fetchMoreTodos.pending('page', page));
      store.dispatch(logout());
      const signedOut = store.getState().todos;

      store.dispatch(action);

      expect(store.getState().todos).toBe(signedOut);
    });

    it('keeps loaded items and sets status to error when rejected', async () => {
      vi.mocked(todosApi.getAll).mockRejectedValueOnce(new Error('Network error'));
      const store = makeTodosStore([todoA], 3);

      await store.dispatch(fetchMoreTodos({ ...defaultFilters, offset: 1 }));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoA]);
      expect(state.status).toBe('error');
    });

    it('does not duplicate items that are already loaded', async () => {
      vi.mocked(todosApi.getAll).mockResolvedValueOnce(nextPage);
      const store = makeTodosStore([todoA, todoB], 3);

      await store.dispatch(fetchMoreTodos({ ...defaultFilters, offset: 2 }));

      expect(store.getState().todos.items.map((t) => t.id)).toEqual(['a', 'b', 'c']);
    });
  });

  describe('positive cases', () => {
    it('appends the next page to the loaded items and updates total', async () => {
      vi.mocked(todosApi.getAll).mockResolvedValueOnce(nextPage);
      const store = makeTodosStore([todoA], 2);

      await store.dispatch(fetchMoreTodos({ ...defaultFilters, offset: 1 }));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoA, todoB, todoC]);
      expect(state.total).toBe(3);
      expect(state.status).toBe('idle');
    });

    it('advances nextOffset by the server page, not by optimistic inserts', async () => {
      vi.mocked(todosApi.getAll).mockResolvedValueOnce(nextPage);
      vi.mocked(todosApi.create).mockReturnValueOnce(
        new Promise(() => {
          return;
        }),
      );
      const store = makeTodosStore([todoA], 3);
      void store.dispatch(addTodo({ description: '', title: 'Optimistic' }));

      await store.dispatch(fetchMoreTodos({ ...defaultFilters, offset: store.getState().todos.nextOffset }));

      expect(todosApi.getAll).toHaveBeenCalledWith({ ...defaultFilters, offset: 1 });
      expect(store.getState().todos.nextOffset).toBe(3);
    });

    it('requests the page with the given offset and leaves filters unchanged', async () => {
      vi.mocked(todosApi.getAll).mockResolvedValueOnce(nextPage);
      const store = makeTodosStore([todoA], 3);

      await store.dispatch(fetchMoreTodos({ ...defaultFilters, offset: 1 }));

      expect(todosApi.getAll).toHaveBeenCalledWith({ ...defaultFilters, offset: 1 });
      expect(store.getState().todos.filters).toEqual(defaultFilters);
    });
  });
});

describe('todos slice — fetchTodoById', () => {
  describe('negative cases', () => {
    const lateResponses = [
      fetchTodoById.fulfilled(todoA, 'older', todoA.id),
      fetchTodoById.rejected(new Error('Network error'), 'older', todoA.id),
    ];

    it.each(lateResponses)('ignores an older $type after opening another todo', (response) => {
      const store = makeTodosStore();

      store.dispatch(fetchTodoById.pending('older', todoA.id));
      store.dispatch(fetchTodoById.pending('newer', todoB.id));
      store.dispatch(fetchTodoById.fulfilled(todoB, 'newer', todoB.id));
      store.dispatch(response);

      expect(store.getState().todos.currentTodo).toEqual(todoB);
      expect(store.getState().todos.currentTodoStatus).toBe('idle');
    });

    it.each(lateResponses)('ignores $type after logout', (response) => {
      const store = makeTodosStore();

      store.dispatch(fetchTodoById.pending('older', todoA.id));
      store.dispatch(logout());
      store.dispatch(response);

      expect(store.getState().todos.currentTodo).toBeNull();
      expect(store.getState().todos.currentTodoStatus).toBe('idle');
    });

    it('sets currentTodoStatus to error for non-404 failures', async () => {
      vi.mocked(todosApi.getOne).mockRejectedValueOnce(new Error('Network error'));
      const store = makeTodosStore();

      await store.dispatch(fetchTodoById('any-id'));

      const state = store.getState().todos;
      expect(state.currentTodoStatus).toBe('error');
      expect(state.currentTodo).toBeNull();
    });

    it('sets currentTodoStatus to not-found for 404 failures', async () => {
      vi.mocked(todosApi.getOne).mockRejectedValueOnce(Object.assign(new Error('Not Found'), { status: 404 }));
      const store = makeTodosStore();

      await store.dispatch(fetchTodoById('missing'));

      const state = store.getState().todos;
      expect(state.currentTodoStatus).toBe('not-found');
      expect(state.currentTodo).toBeNull();
    });

    it('does not affect the items list on rejection', async () => {
      vi.mocked(todosApi.getOne).mockRejectedValueOnce(new Error('fail'));
      const store = makeTodosStore([todoA]);

      await store.dispatch(fetchTodoById('other'));

      expect(store.getState().todos.items).toEqual([todoA]);
    });
  });

  describe('positive cases', () => {
    it('sets currentTodo and currentTodoStatus to idle on fulfillment', async () => {
      vi.mocked(todosApi.getOne).mockResolvedValueOnce(todoA);
      const store = makeTodosStore();

      await store.dispatch(fetchTodoById(todoA.id));

      const state = store.getState().todos;
      expect(state.currentTodo).toEqual(todoA);
      expect(state.currentTodoStatus).toBe('idle');
    });

    it('sets currentTodoStatus to loading on pending', () => {
      vi.mocked(todosApi.getOne).mockReturnValueOnce(
        new Promise(() => {
          return;
        }),
      );
      const store = makeTodosStore();

      void store.dispatch(fetchTodoById(todoA.id));

      expect(store.getState().todos.currentTodoStatus).toBe('loading');
    });

    it('updates the matching item in the list on fulfillment', async () => {
      const updated = { ...todoA, title: 'Updated' };
      vi.mocked(todosApi.getOne).mockResolvedValueOnce(updated);
      const store = makeTodosStore([todoA]);

      await store.dispatch(fetchTodoById(todoA.id));

      expect(store.getState().todos.items[0].title).toBe('Updated');
    });

    it('does not add the fetched todo to items when not already in the list', async () => {
      vi.mocked(todosApi.getOne).mockResolvedValueOnce(todoA);
      const store = makeTodosStore();

      await store.dispatch(fetchTodoById(todoA.id));

      expect(store.getState().todos.items).toEqual([]);
    });
  });
});

describe('todos slice — addTodo', () => {
  describe('negative cases', () => {
    it('removes the optimistic item and decrements total on rejection', async () => {
      vi.mocked(todosApi.create).mockRejectedValueOnce(new Error('fail'));
      const store = makeTodosStore([todoA], 1);

      await store.dispatch(addTodo({ description: 'd', title: 't' }));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoA]);
      expect(state.total).toBe(1);
    });

    it('does not decrement total on rejection after fetchTodos replaces the list', () => {
      const store = makeTodosStore([todoA], 1);
      const arg = { description: 'd', title: 't' };

      store.dispatch(addTodo.pending('add-1', arg));
      store.dispatch(fetchTodos.pending('fetch-1', defaultFilters));
      store.dispatch(
        fetchTodos.fulfilled(
          { data: [todoB], meta: { completed: 1, limit: 10, offset: 0, total: 1 } },
          'fetch-1',
          defaultFilters,
        ),
      );
      store.dispatch(addTodo.rejected(new Error('fail'), 'add-1', arg));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoB]);
      expect(state.total).toBe(1);
    });

    it('does not decrement total on rejection after logout resets state', () => {
      const store = makeTodosStore([todoA], 1);
      const arg = { description: 'd', title: 't' };

      store.dispatch(addTodo.pending('add-2', arg));
      store.dispatch(logout());
      store.dispatch(addTodo.rejected(new Error('fail'), 'add-2', arg));

      const state = store.getState().todos;
      expect(state.items).toEqual([]);
      expect(state.total).toBe(0);
    });
  });

  describe('positive cases', () => {
    it('prepends a temp item to items on pending', () => {
      vi.mocked(todosApi.create).mockReturnValueOnce(
        new Promise(() => {
          return;
        }),
      );
      const store = makeTodosStore([todoA], 1);

      void store.dispatch(addTodo({ description: 'd', title: 'New' }));

      const state = store.getState().todos;
      expect(state.items[0].title).toBe('New');
      expect(state.items[0].id).toMatch(/^optimistic-/);
      expect(state.total).toBe(2);
    });

    it('marks the optimistic item as not completed', () => {
      vi.mocked(todosApi.create).mockReturnValueOnce(
        new Promise(() => {
          return;
        }),
      );
      const store = makeTodosStore();

      void store.dispatch(addTodo({ description: '', title: 'New' }));

      expect(store.getState().todos.items[0].completed).toBe(false);
    });

    it('replaces the temp item with the API response on fulfilled', async () => {
      const created: Todo = { completed: false, description: 'd', id: 'real-id', title: 'New' };
      vi.mocked(todosApi.create).mockResolvedValueOnce(created);
      const store = makeTodosStore([todoA], 1);

      await store.dispatch(addTodo({ description: 'd', title: 'New' }));

      const state = store.getState().todos;
      expect(state.items.find((t) => t.id === 'real-id')).toBeDefined();
      expect(state.items.some((t) => t.id.startsWith('optimistic-'))).toBe(false);
    });

    it('preserves the optimistic title when the API response has an empty title', async () => {
      const created: Todo = { completed: false, description: 'd', id: 'real-id', title: '' };
      vi.mocked(todosApi.create).mockResolvedValueOnce(created);
      const store = makeTodosStore([todoA], 1);

      await store.dispatch(addTodo({ description: 'd', title: 'My Task' }));

      expect(store.getState().todos.items.find((t) => t.id === 'real-id')?.title).toBe('My Task');
    });
  });
});

describe('todos slice — deleteTodo', () => {
  describe('negative cases', () => {
    it('does not call the API and restores the item when the id is optimistic', async () => {
      const optimisticTodo: Todo = { ...todoA, id: 'optimistic-abc' };
      const store = makeTodosStore([optimisticTodo], 1);

      const result = await store.dispatch(deleteTodo(optimisticTodo.id));

      expect(todosApi.delete).not.toHaveBeenCalled();
      expect(store.getState().todos.items).toEqual([optimisticTodo]);
      expect(store.getState().todos.total).toBe(1);
      expect(result.payload).toEqual({ silent: true });
    });

    it('restores the item and increments total on rejection', async () => {
      vi.mocked(todosApi.delete).mockRejectedValueOnce(new Error('fail'));
      const store = makeTodosStore([todoA, todoB], 2);

      await store.dispatch(deleteTodo(todoA.id));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoA, todoB]);
      expect(state.total).toBe(2);
      expect(state.nextOffset).toBe(2);
    });

    it('does not duplicate or increment total when rejected after fetchTodos returns the todo', () => {
      const store = makeTodosStore([todoA, todoB], 2, 1);

      store.dispatch(deleteTodo.pending('del-1', todoA.id));
      store.dispatch(fetchTodos.pending('fetch-1', defaultFilters));
      store.dispatch(
        fetchTodos.fulfilled(
          { data: [todoA, todoB], meta: { completed: 1, limit: 10, offset: 0, total: 2 } },
          'fetch-1',
          defaultFilters,
        ),
      );
      store.dispatch(deleteTodo.rejected(new Error('fail'), 'del-1', todoA.id));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoA, todoB]);
      expect(state.total).toBe(2);
      expect(state.completed).toBe(1);
      expect(state._pendingDeletes).toEqual({});
    });

    it('does not reinsert the todo when rejected after fetchTodos loads another page', () => {
      const todoC: Todo = { completed: false, description: 'desc-c', id: 'c', title: 'Cherry' };
      const nextPageFilters: TodoFilters = { ...defaultFilters, offset: 1 };
      const store = makeTodosStore([todoA, todoB], 2, 1);

      store.dispatch(deleteTodo.pending('del-2', todoA.id));
      store.dispatch(fetchTodos.pending('fetch-2', nextPageFilters));
      store.dispatch(
        fetchTodos.fulfilled(
          { data: [todoC], meta: { completed: 0, limit: 10, offset: 1, total: 3 } },
          'fetch-2',
          nextPageFilters,
        ),
      );
      store.dispatch(deleteTodo.rejected(new Error('fail'), 'del-2', todoA.id));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoC]);
      expect(state.total).toBe(3);
      expect(state.completed).toBe(0);
      expect(state._pendingDeletes).toEqual({});
    });

    it('does not roll back when rejected after fetchMoreTodos refreshes the list', () => {
      const todoC: Todo = { completed: false, description: 'desc-c', id: 'c', title: 'Cherry' };
      const nextPageFilters: TodoFilters = { ...defaultFilters, offset: 1 };
      const store = makeTodosStore([todoA, todoB], 2, 1);

      store.dispatch(deleteTodo.pending('del-3', todoA.id));
      store.dispatch(fetchMoreTodos.pending('more-1', nextPageFilters));
      store.dispatch(
        fetchMoreTodos.fulfilled(
          { data: [todoC], meta: { completed: 1, limit: 10, offset: 1, total: 3 } },
          'more-1',
          nextPageFilters,
        ),
      );
      store.dispatch(deleteTodo.rejected(new Error('fail'), 'del-3', todoA.id));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoB, todoC]);
      expect(state.total).toBe(3);
      expect(state.completed).toBe(1);
      expect(state._pendingDeletes).toEqual({});
    });

    it('still rolls back when an in-between fetchTodos is stale or fails', () => {
      const store = makeTodosStore([todoA, todoB], 2, 1);

      store.dispatch(deleteTodo.pending('del-4', todoA.id));
      store.dispatch(fetchTodos.pending('fetch-old', defaultFilters));
      store.dispatch(fetchTodos.pending('fetch-new', defaultFilters));
      store.dispatch(
        fetchTodos.fulfilled(
          { data: [todoB], meta: { completed: 1, limit: 10, offset: 0, total: 1 } },
          'fetch-old',
          defaultFilters,
        ),
      );
      store.dispatch(fetchTodos.rejected(new Error('network'), 'fetch-new', defaultFilters));
      store.dispatch(deleteTodo.rejected(new Error('fail'), 'del-4', todoA.id));

      const state = store.getState().todos;
      expect(state.items).toEqual([todoA, todoB]);
      expect(state.total).toBe(2);
      expect(state.completed).toBe(1);
      expect(state._pendingDeletes).toEqual({});
    });

    it('restores the completed count when deleting a completed item is rejected', async () => {
      vi.mocked(todosApi.delete).mockRejectedValueOnce(new Error('fail'));
      const store = makeTodosStore([todoA, todoB], 2, 1);

      await store.dispatch(deleteTodo(todoB.id));

      expect(store.getState().todos.completed).toBe(1);
    });

    it('keeps the completed count when deleting an open item', async () => {
      vi.mocked(todosApi.delete).mockResolvedValueOnce();
      const store = makeTodosStore([todoA, todoB], 2, 1);

      await store.dispatch(deleteTodo(todoA.id));

      expect(store.getState().todos.completed).toBe(1);
    });

    it('is a no-op when the id does not exist', async () => {
      vi.mocked(todosApi.delete).mockResolvedValueOnce();
      const store = makeTodosStore([todoA], 1);

      await store.dispatch(deleteTodo('does-not-exist'));

      expect(store.getState().todos.items).toEqual([todoA]);
      expect(store.getState().todos.total).toBe(1);
    });
  });

  describe('positive cases', () => {
    it('removes the item optimistically on pending', () => {
      vi.mocked(todosApi.delete).mockReturnValueOnce(
        new Promise(() => {
          return;
        }),
      );
      const store = makeTodosStore([todoA, todoB], 2);

      void store.dispatch(deleteTodo(todoA.id));

      const state = store.getState().todos;
      expect(state.items.find((t) => t.id === todoA.id)).toBeUndefined();
      expect(state.total).toBe(1);
    });

    it('decrements the completed count when a completed item is deleted', async () => {
      vi.mocked(todosApi.delete).mockResolvedValueOnce();
      const store = makeTodosStore([todoA, todoB], 2, 1);

      await store.dispatch(deleteTodo(todoB.id));

      expect(store.getState().todos.completed).toBe(0);
    });

    it('removes the rollback snapshot on fulfilled', async () => {
      vi.mocked(todosApi.delete).mockResolvedValueOnce();
      const store = makeTodosStore([todoA], 1);

      await store.dispatch(deleteTodo(todoA.id));

      expect(store.getState().todos._pendingDeletes).toEqual({});
    });

    it('decrements nextOffset once the server confirms the delete', async () => {
      vi.mocked(todosApi.delete).mockResolvedValueOnce();
      const store = makeTodosStore([todoA, todoB], 2);

      await store.dispatch(deleteTodo(todoA.id));

      expect(store.getState().todos.nextOffset).toBe(1);
    });
  });
});

describe('todos slice — toggleTodo', () => {
  describe('negative cases', () => {
    it('does not call the API and restores the completed flag when the id is optimistic', async () => {
      const optimisticTodo: Todo = { ...todoA, id: 'optimistic-abc' };
      const store = makeTodosStore([optimisticTodo]);

      const result = await store.dispatch(toggleTodo(optimisticTodo.id));

      expect(todosApi.update).not.toHaveBeenCalled();
      expect(store.getState().todos.items.find((t) => t.id === optimisticTodo.id)?.completed).toBe(todoA.completed);
      expect(result.payload).toEqual({ silent: true });
    });

    it('restores the original completed value on rejection', async () => {
      vi.mocked(todosApi.update).mockRejectedValueOnce(new Error('fail'));
      const store = makeTodosStore([todoA]);

      await store.dispatch(toggleTodo(todoA.id));

      expect(store.getState().todos.items.find((t) => t.id === todoA.id)?.completed).toBe(todoA.completed);
    });

    it('restores the completed count on rejection', async () => {
      vi.mocked(todosApi.update).mockRejectedValueOnce(new Error('fail'));
      const store = makeTodosStore([todoA], 1, 0);

      await store.dispatch(toggleTodo(todoA.id));

      expect(store.getState().todos.completed).toBe(0);
    });

    it('is a no-op when the id does not exist', async () => {
      vi.mocked(todosApi.update).mockRejectedValueOnce(new Error('Not found'));
      const store = makeTodosStore([todoA]);

      await store.dispatch(toggleTodo('missing'));

      expect(store.getState().todos.items).toEqual([todoA]);
    });
  });

  describe('positive cases', () => {
    it('flips the completed flag optimistically on pending', () => {
      vi.mocked(todosApi.update).mockReturnValueOnce(
        new Promise(() => {
          return;
        }),
      );
      const store = makeTodosStore([todoA]);

      void store.dispatch(toggleTodo(todoA.id));

      expect(store.getState().todos.items.find((t) => t.id === todoA.id)?.completed).toBe(!todoA.completed);
    });

    it('updates the item with the API response on fulfilled', async () => {
      const updated = { ...todoA, completed: true };
      vi.mocked(todosApi.update).mockResolvedValueOnce(updated);
      const store = makeTodosStore([todoA]);

      await store.dispatch(toggleTodo(todoA.id));

      expect(store.getState().todos.items.find((t) => t.id === todoA.id)?.completed).toBe(true);
    });

    it('increments the completed count when an item is completed', async () => {
      vi.mocked(todosApi.update).mockResolvedValueOnce({ ...todoA, completed: true });
      const store = makeTodosStore([todoA], 1, 0);

      await store.dispatch(toggleTodo(todoA.id));

      expect(store.getState().todos.completed).toBe(1);
    });

    it('decrements the completed count when an item is reopened', async () => {
      vi.mocked(todosApi.update).mockResolvedValueOnce({ ...todoB, completed: false });
      const store = makeTodosStore([todoB], 1, 1);

      await store.dispatch(toggleTodo(todoB.id));

      expect(store.getState().todos.completed).toBe(0);
    });
  });
});

describe('todos slice — updateTodo', () => {
  describe('negative cases', () => {
    it('does not call the API and restores the original values when the id is optimistic', async () => {
      const optimisticTodo: Todo = { ...todoA, id: 'optimistic-abc' };
      const store = makeTodosStore([optimisticTodo]);

      const result = await store.dispatch(updateTodo({ id: optimisticTodo.id, title: 'Changed' }));

      expect(todosApi.update).not.toHaveBeenCalled();
      expect(store.getState().todos.items.find((t) => t.id === optimisticTodo.id)?.title).toBe(todoA.title);
      expect(result.payload).toEqual({ silent: true });
    });

    it('restores the original title on rejection', async () => {
      vi.mocked(todosApi.update).mockRejectedValueOnce(new Error('fail'));
      const store = makeTodosStore([todoA]);

      await store.dispatch(updateTodo({ id: todoA.id, title: 'Changed' }));

      expect(store.getState().todos.items.find((t) => t.id === todoA.id)?.title).toBe(todoA.title);
    });

    it('restores the original description on rejection', async () => {
      vi.mocked(todosApi.update).mockRejectedValueOnce(new Error('fail'));
      const store = makeTodosStore([todoA]);

      await store.dispatch(updateTodo({ description: 'Changed', id: todoA.id }));

      expect(store.getState().todos.items.find((t) => t.id === todoA.id)?.description).toBe(todoA.description);
    });

    it('is a no-op when the id does not exist', async () => {
      vi.mocked(todosApi.update).mockRejectedValueOnce(new Error('fail'));
      const store = makeTodosStore([todoA]);

      await store.dispatch(updateTodo({ id: 'missing', title: 'x' }));

      expect(store.getState().todos.items).toEqual([todoA]);
    });
  });

  describe('positive cases', () => {
    it('applies the title change optimistically on pending', () => {
      vi.mocked(todosApi.update).mockReturnValueOnce(
        new Promise(() => {
          return;
        }),
      );
      const store = makeTodosStore([todoA]);

      void store.dispatch(updateTodo({ id: todoA.id, title: 'New title' }));

      expect(store.getState().todos.items.find((t) => t.id === todoA.id)?.title).toBe('New title');
    });

    it('applies the description change optimistically on pending', () => {
      vi.mocked(todosApi.update).mockReturnValueOnce(
        new Promise(() => {
          return;
        }),
      );
      const store = makeTodosStore([todoA]);

      void store.dispatch(updateTodo({ description: 'New desc', id: todoA.id }));

      expect(store.getState().todos.items.find((t) => t.id === todoA.id)?.description).toBe('New desc');
    });

    it('updates the item with the API response on fulfilled', async () => {
      const updated: Todo = { ...todoA, description: 'API desc', title: 'API title' };
      vi.mocked(todosApi.update).mockResolvedValueOnce(updated);
      const store = makeTodosStore([todoA]);

      await store.dispatch(updateTodo({ id: todoA.id, title: 'API title' }));

      const item = store.getState().todos.items.find((t) => t.id === todoA.id);
      expect(item?.title).toBe('API title');
      expect(item?.description).toBe('API desc');
    });

    it('clears the pending update snapshot on fulfilled', async () => {
      vi.mocked(todosApi.update).mockResolvedValueOnce({ ...todoA, title: 'New' });
      const store = makeTodosStore([todoA]);

      await store.dispatch(updateTodo({ id: todoA.id, title: 'New' }));

      expect(store.getState().todos._pendingUpdates).toEqual({});
    });
  });
});

describe('todos slice — setLimit', () => {
  describe('positive cases', () => {
    it('updates the limit', () => {
      const store = makeTodosStore();
      store.dispatch(setLimit(20));

      expect(store.getState().todos.filters.limit).toBe(20);
    });

    it('resets offset back to 0', () => {
      const store = configureStore({
        preloadedState: {
          todos: {
            _pendingDeletes: {},
            _pendingUpdates: {},
            completed: 0,
            currentTodo: null,
            currentTodoStatus: 'idle',
            filters: { ...defaultFilters, offset: 30 },
            items: [],
            nextOffset: 0,
            status: 'idle',
            total: 0,
          } satisfies TodosState,
        },
        reducer: { todos: todosReducer },
      });

      store.dispatch(setLimit(20));

      expect(store.getState().todos.filters.offset).toBe(0);
    });
  });
});

describe('todos slice — setOffset', () => {
  describe('positive cases', () => {
    it('updates the offset', () => {
      const store = makeTodosStore();
      store.dispatch(setOffset(10));

      expect(store.getState().todos.filters.offset).toBe(10);
    });

    it('does not touch other filter fields', () => {
      const store = configureStore({
        preloadedState: {
          todos: {
            _pendingDeletes: {},
            _pendingUpdates: {},
            completed: 0,
            currentTodo: null,
            currentTodoStatus: 'idle',
            filters: { ...defaultFilters, query: 'hi' },
            items: [],
            nextOffset: 0,
            status: 'idle',
            total: 0,
          } satisfies TodosState,
        },
        reducer: { todos: todosReducer },
      });

      store.dispatch(setOffset(5));

      expect(store.getState().todos.filters.query).toBe('hi');
    });
  });
});

describe('todos slice — setOrder', () => {
  describe('positive cases', () => {
    it('updates the order', () => {
      const store = makeTodosStore();
      store.dispatch(setOrder('desc'));

      expect(store.getState().todos.filters.order).toBe('desc');
    });

    it('resets offset back to 0', () => {
      const store = configureStore({
        preloadedState: {
          todos: {
            _pendingDeletes: {},
            _pendingUpdates: {},
            completed: 0,
            currentTodo: null,
            currentTodoStatus: 'idle',
            filters: { ...defaultFilters, offset: 10 },
            items: [],
            nextOffset: 0,
            status: 'idle',
            total: 0,
          } satisfies TodosState,
        },
        reducer: { todos: todosReducer },
      });

      store.dispatch(setOrder('desc'));

      expect(store.getState().todos.filters.offset).toBe(0);
    });
  });
});

describe('todos slice — setSortBy', () => {
  describe('positive cases', () => {
    it('updates the sortBy', () => {
      const store = makeTodosStore();
      store.dispatch(setSortBy('completed'));

      expect(store.getState().todos.filters.sortBy).toBe('completed');
    });

    it('resets offset back to 0', () => {
      const store = configureStore({
        preloadedState: {
          todos: {
            _pendingDeletes: {},
            _pendingUpdates: {},
            completed: 0,
            currentTodo: null,
            currentTodoStatus: 'idle',
            filters: { ...defaultFilters, offset: 10 },
            items: [],
            nextOffset: 0,
            status: 'idle',
            total: 0,
          } satisfies TodosState,
        },
        reducer: { todos: todosReducer },
      });

      store.dispatch(setSortBy('completed'));

      expect(store.getState().todos.filters.offset).toBe(0);
    });
  });
});

describe('todos slice — updateFilters', () => {
  describe('positive cases', () => {
    it('merges partial filters', () => {
      const store = makeTodosStore();
      store.dispatch(updateFilters({ query: 'hello' }));

      const { filters } = store.getState().todos;
      expect(filters.query).toBe('hello');
      expect(filters.limit).toBe(10);
    });

    it('resets offset back to 0', () => {
      const store = configureStore({
        preloadedState: {
          todos: {
            _pendingDeletes: {},
            _pendingUpdates: {},
            completed: 0,
            currentTodo: null,
            currentTodoStatus: 'idle',
            filters: { ...defaultFilters, offset: 10 },
            items: [],
            nextOffset: 0,
            status: 'idle',
            total: 0,
          } satisfies TodosState,
        },
        reducer: { todos: todosReducer },
      });

      store.dispatch(updateFilters({ query: 'hi' }));

      expect(store.getState().todos.filters.offset).toBe(0);
    });
  });
});

describe('todos slice — logout', () => {
  describe('positive cases', () => {
    it("logout clears the previous session's todos", () => {
      const store = makeTodosStore([todoA, todoB], 2);
      store.dispatch(updateFilters({ offset: 20, query: 'milk' }));

      store.dispatch(logout());

      const state = store.getState().todos;
      expect(state.items).toEqual([]);
      expect(state.total).toBe(0);
      expect(state.nextOffset).toBe(0);
      expect(state.currentTodo).toBeNull();
      expect(state.currentTodoStatus).toBe('idle');
      expect(state.filters).toEqual(defaultFilters);
    });
  });
});
