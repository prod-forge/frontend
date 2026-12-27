import type { PayloadAction } from '@reduxjs/toolkit';

import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type { TodosResponse } from '../../interfaces/todos';
import type { LimitValue, Order, SortBy, Todo, TodoFilters, TodosState } from './todos.types';

import { todosApi } from '../../api/todos.api';
import { getCoreConfig } from '../../config/core-config';
import { serializeApiError } from '../../errors/serialize-api-error';
import { logout } from '../auth/auth.slices';

const TEMP_ID_PREFIX = 'optimistic-';

const initialState: TodosState = {
  _pendingDeletes: {},
  _pendingUpdates: {},
  completed: 0,
  currentTodo: null,
  currentTodoStatus: 'idle',
  filters: {
    limit: 10,
    offset: 0,
    order: 'asc',
    query: '',
    sortBy: 'title',
  },
  items: [],
  nextOffset: 0,
  status: 'idle',
  total: 0,
};

export const fetchTodos = createAsyncThunk<TodosResponse, TodoFilters>(
  'todos/fetchAll',
  (filters) => {
    getCoreConfig().logger.debug(
      `limit=${filters.limit} offset=${filters.offset} order=${filters.order} sortBy=${filters.sortBy}`,
      'todos/fetchAll',
    );

    return todosApi.getAll(filters);
  },
  { serializeError: serializeApiError },
);

// Appends the next page instead of replacing the list (infinite lists on mobile); filters stay untouched.
export const fetchMoreTodos = createAsyncThunk<TodosResponse, TodoFilters>(
  'todos/fetchMore',
  (filters) => {
    getCoreConfig().logger.debug(`offset=${filters.offset} limit=${filters.limit}`, 'todos/fetchMore');

    return todosApi.getAll(filters);
  },
  { serializeError: serializeApiError },
);

export const fetchTodoById = createAsyncThunk<
  Todo,
  string,
  { rejectValue: { kind: 'error' | 'not-found'; silent?: boolean } }
>(
  'todos/fetchById',
  async (id, { rejectWithValue }) => {
    const { logger } = getCoreConfig();
    logger.debug(`Fetching todo ${id}`, 'todos/fetchById');
    try {
      return await todosApi.getOne(id);
    } catch (error) {
      const status = (error as { status?: number }).status;

      // Rethrown with its status so the auth listener can end an expired session.
      if (status === 401) {
        throw error;
      }

      if (status === 404) {
        logger.debug(`Todo not found: ${id}`, 'todos/fetchById');
      }

      return rejectWithValue(status === 404 ? { kind: 'not-found', silent: true } : { kind: 'error' });
    }
  },
  { serializeError: serializeApiError },
);

export const addTodo = createAsyncThunk<Todo, { description: string; title: string }>(
  'todos/add',
  (payload) => {
    getCoreConfig().logger.debug('Creating todo', 'todos/add');

    return todosApi.create(payload);
  },
  { serializeError: serializeApiError },
);

export const deleteTodo = createAsyncThunk<string, string, { rejectValue: { silent: boolean } }>(
  'todos/delete',
  async (id, { rejectWithValue }) => {
    if (id.startsWith(TEMP_ID_PREFIX)) {
      return rejectWithValue({ silent: true });
    }

    getCoreConfig().logger.debug(`Deleting todo ${id}`, 'todos/delete');
    await todosApi.delete(id);

    return id;
  },
  { serializeError: serializeApiError },
);

export const toggleTodo = createAsyncThunk<Todo, string, { rejectValue: { silent: boolean } }>(
  'todos/toggle',
  (id, { getState, rejectWithValue }) => {
    if (id.startsWith(TEMP_ID_PREFIX)) {
      return rejectWithValue({ silent: true });
    }

    // pending has already flipped todo.completed, so todo.completed is the new desired value
    const state = (getState() as { todos: TodosState }).todos;
    const todo = state.items.find((t) => t.id === id);

    if (!todo) {
      throw new Error('Todo not found');
    }

    getCoreConfig().logger.debug(`Toggling todo ${id} to completed=${todo.completed}`, 'todos/toggle');

    return todosApi.update(id, { completed: todo.completed });
  },
  { serializeError: serializeApiError },
);

export const updateTodo = createAsyncThunk<
  Todo,
  { description?: string; id: string; title?: string },
  { rejectValue: { silent: boolean } }
>(
  'todos/update',
  ({ id, ...data }, { rejectWithValue }) => {
    if (id.startsWith(TEMP_ID_PREFIX)) {
      return rejectWithValue({ silent: true });
    }

    getCoreConfig().logger.debug(`Updating todo ${id}: ${Object.keys(data).join(', ')}`, 'todos/update');

    return todosApi.update(id, data);
  },
  { serializeError: serializeApiError },
);

const resetPagination = (state: TodosState): void => {
  state.filters.offset = 0;
};

const todosSlice = createSlice({
  extraReducers: (builder) => {
    builder
      // a new session must not see the previous user's list
      .addCase(logout, () => initialState)

      // fetchTodos
      .addCase(fetchTodos.pending, (state, action) => {
        state._fetchTodosRequestId = action.meta.requestId;
        state.status = 'loading';
      })
      .addCase(fetchTodos.fulfilled, (state, action) => {
        // an older request answering late (or one started before logout) must not overwrite the list
        if (action.meta.requestId !== state._fetchTodosRequestId) return;

        // pending delete snapshots belong to the replaced list; rolling them back would duplicate items or corrupt counts
        state._pendingDeletes = {};
        state.status = 'idle';
        state.items = action.payload.data;
        state.nextOffset = action.meta.arg.offset + action.payload.data.length;
        state.total = action.payload.meta.total;
        state.completed = action.payload.meta.completed;
      })
      .addCase(fetchTodos.rejected, (state, action) => {
        if (action.meta.requestId !== state._fetchTodosRequestId) return;

        state.status = 'error';
      })

      // fetchMoreTodos
      .addCase(fetchMoreTodos.pending, (state, action) => {
        state._fetchTodosRequestId = action.meta.requestId;
        state.status = 'loading';
      })
      .addCase(fetchMoreTodos.fulfilled, (state, action) => {
        if (action.meta.requestId !== state._fetchTodosRequestId) return;

        // pending delete snapshots belong to the pre-refetch list; rolling them back would duplicate items or corrupt counts
        state._pendingDeletes = {};
        state.status = 'idle';
        const loadedIds = new Set(state.items.map((t) => t.id));
        state.items.push(...action.payload.data.filter((t) => !loadedIds.has(t.id)));
        state.nextOffset = action.meta.arg.offset + action.payload.data.length;
        state.total = action.payload.meta.total;
        state.completed = action.payload.meta.completed;
      })
      .addCase(fetchMoreTodos.rejected, (state, action) => {
        if (action.meta.requestId !== state._fetchTodosRequestId) return;

        state.status = 'error';
      })
      // fetchTodoById
      .addCase(fetchTodoById.pending, (state, action) => {
        state._fetchTodoByIdRequestId = action.meta.requestId;
        state.currentTodo = null;
        state.currentTodoStatus = 'loading';
      })
      .addCase(fetchTodoById.fulfilled, (state, action) => {
        if (action.meta.requestId !== state._fetchTodoByIdRequestId) return;
        state.currentTodo = action.payload;
        state.currentTodoStatus = 'idle';
        const idx = state.items.findIndex((t) => t.id === action.payload.id);
        if (idx !== -1) {
          state.items[idx] = action.payload;
        }
      })
      .addCase(fetchTodoById.rejected, (state, action) => {
        if (action.meta.requestId !== state._fetchTodoByIdRequestId) return;
        state.currentTodo = null;
        state.currentTodoStatus = action.payload?.kind === 'not-found' ? 'not-found' : 'error';
      })

      // addTodo — optimistic: prepend temp item on pending, replace on fulfilled, remove on rejected
      .addCase(addTodo.pending, (state, action) => {
        state.items.unshift({
          completed: false,
          description: action.meta.arg.description,
          id: `${TEMP_ID_PREFIX}${action.meta.requestId}`,
          title: action.meta.arg.title,
        });
        state.total += 1;
      })
      .addCase(addTodo.fulfilled, (state, action) => {
        const tempId = `${TEMP_ID_PREFIX}${action.meta.requestId}`;
        const idx = state.items.findIndex((t) => t.id === tempId);

        if (idx !== -1) {
          const optimistic = state.items[idx];
          // API may omit fields on creation; keep optimistic values as fallback
          const created: Partial<Todo> = action.payload;
          state.items[idx] = {
            ...optimistic,
            ...action.payload,
            description: created.description ?? optimistic.description,
            title: created.title || optimistic.title,
          };
        }
      })
      .addCase(addTodo.rejected, (state, action) => {
        const tempId = `${TEMP_ID_PREFIX}${action.meta.requestId}`;
        const index = state.items.findIndex((t) => t.id === tempId);

        if (index !== -1) {
          state.items.splice(index, 1);
          state.total -= 1;
        }
      })

      // deleteTodo — optimistic: remove on pending, restore on rejected
      .addCase(deleteTodo.pending, (state, action) => {
        const id = action.meta.arg;
        const index = state.items.findIndex((t) => t.id === id);

        if (index !== -1) {
          const item = state.items[index];
          state._pendingDeletes[action.meta.requestId] = { index, item };
          state.items.splice(index, 1);
          state.total -= 1;
          if (item.completed) state.completed -= 1;
        }
      })
      .addCase(deleteTodo.fulfilled, (state, action) => {
        delete state._pendingDeletes[action.meta.requestId];
        // The server list shrank: re-reading one item (deduped) is safer than skipping one.
        state.nextOffset = Math.max(0, state.nextOffset - 1);
      })
      .addCase(deleteTodo.rejected, (state, action) => {
        const snapshot = state._pendingDeletes[action.meta.requestId];

        if (snapshot) {
          state.items.splice(snapshot.index, 0, snapshot.item);
          state.total += 1;
          if (snapshot.item.completed) state.completed += 1;
          delete state._pendingDeletes[action.meta.requestId];
        }
      })

      // toggleTodo — optimistic: flip on pending, confirm on fulfilled, flip back on rejected
      .addCase(toggleTodo.pending, (state, action) => {
        const todo = state.items.find((t) => t.id === action.meta.arg);

        if (todo) {
          todo.completed = !todo.completed;
          state.completed += todo.completed ? 1 : -1;
        }
      })
      .addCase(toggleTodo.fulfilled, (state, action) => {
        const idx = state.items.findIndex((t) => t.id === action.payload.id);

        if (idx !== -1) {
          state.items[idx] = action.payload;
        }
      })
      .addCase(toggleTodo.rejected, (state, action) => {
        const todo = state.items.find((t) => t.id === action.meta.arg);

        if (todo) {
          todo.completed = !todo.completed;
          state.completed += todo.completed ? 1 : -1;
        }
      })

      // updateTodo — optimistic: apply on pending, confirm on fulfilled, restore on rejected
      .addCase(updateTodo.pending, (state, action) => {
        const inList = state.items.find((t) => t.id === action.meta.arg.id);
        const isCurrent = state.currentTodo?.id === action.meta.arg.id;
        const source = inList ?? (isCurrent ? state.currentTodo : undefined);

        if (!source) return;

        state._pendingUpdates[action.meta.requestId] = {
          description: source.description,
          title: source.title,
        };

        if (inList) {
          if (action.meta.arg.title !== undefined) inList.title = action.meta.arg.title;
          if (action.meta.arg.description !== undefined) inList.description = action.meta.arg.description;
        }

        if (isCurrent && state.currentTodo) {
          if (action.meta.arg.title !== undefined) state.currentTodo.title = action.meta.arg.title;
          if (action.meta.arg.description !== undefined) state.currentTodo.description = action.meta.arg.description;
        }
      })
      .addCase(updateTodo.fulfilled, (state, action) => {
        const idx = state.items.findIndex((t) => t.id === action.payload.id);
        if (idx !== -1) {
          state.items[idx] = action.payload;
        }
        if (state.currentTodo?.id === action.payload.id) {
          state.currentTodo = action.payload;
        }
        delete state._pendingUpdates[action.meta.requestId];
      })
      .addCase(updateTodo.rejected, (state, action) => {
        const original = state._pendingUpdates[action.meta.requestId];

        if (original) {
          const inList = state.items.find((t) => t.id === action.meta.arg.id);
          if (inList) {
            inList.title = original.title;
            inList.description = original.description;
          }
          if (state.currentTodo?.id === action.meta.arg.id) {
            state.currentTodo.title = original.title;
            state.currentTodo.description = original.description;
          }
          delete state._pendingUpdates[action.meta.requestId];
        }
      });
  },

  initialState,

  name: 'todos',

  reducers: {
    clearCurrentTodo(state) {
      state.currentTodo = null;
      state.currentTodoStatus = 'loading';
    },

    setLimit(state, action: PayloadAction<LimitValue>) {
      state.filters.limit = action.payload;
      resetPagination(state);
    },

    setOffset(state, action: PayloadAction<number>) {
      state.filters.offset = action.payload;
    },

    setOrder(state, action: PayloadAction<Order>) {
      state.filters.order = action.payload;
      resetPagination(state);
    },

    setSortBy(state, action: PayloadAction<SortBy>) {
      state.filters.sortBy = action.payload;
      resetPagination(state);
    },

    updateFilters(state, action: PayloadAction<Partial<TodoFilters>>) {
      state.filters = { ...state.filters, ...action.payload };
      resetPagination(state);
    },
  },
});

export const { clearCurrentTodo, setLimit, setOffset, setOrder, setSortBy, updateFilters } = todosSlice.actions;

export const todosReducer = todosSlice.reducer;
