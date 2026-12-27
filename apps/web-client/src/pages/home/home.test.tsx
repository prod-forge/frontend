import type { TodoFilters, TodosResponse } from '@prod-forge-todolist-frontend/core';

import { authReducer, sessionRestored, setOffset, todosApi, todosReducer } from '@prod-forge-todolist-frontend/core';
import { applyTodosQuery, todos } from '@prod-forge-todolist-frontend/test-data';
import { configureStore } from '@reduxjs/toolkit';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Home } from './home';

const applyFilters = (filters: TodoFilters): Promise<TodosResponse> => {
  return Promise.resolve(
    applyTodosQuery(todos, {
      limit: filters.limit,
      offset: filters.offset,
      order: filters.order,
      search: filters.query,
      sortBy: filters.sortBy,
    }),
  );
};

const applyFiltersTo = (source: typeof todos, filters: TodoFilters): Promise<TodosResponse> =>
  Promise.resolve(
    applyTodosQuery(source, {
      limit: filters.limit,
      offset: filters.offset,
      order: filters.order,
      search: filters.query,
      sortBy: filters.sortBy,
    }),
  );

const mockServerTodos = (initial: typeof todos): void => {
  let serverTodos = [...initial];

  vi.mocked(todosApi.getAll).mockImplementation((filters) => applyFiltersTo(serverTodos, filters));
  vi.mocked(todosApi.delete).mockImplementation((id) => {
    serverTodos = serverTodos.filter((t) => t.id !== id);

    return Promise.resolve();
  });
};

const renderHome = async (
  options: { authenticated?: boolean; waitForTodos?: boolean } = {},
): Promise<ReturnType<typeof render>> => {
  const { authenticated = true, waitForTodos = true } = options;
  const store = configureStore({ reducer: { auth: authReducer, todos: todosReducer } });

  if (authenticated) {
    store.dispatch(sessionRestored({ token: 'test-token', user: { email: 'a@b.com' } }));
  }

  const view = render(
    <Provider store={store}>
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    </Provider>,
  );

  if (authenticated && waitForTodos) {
    await screen.findAllByRole('article');
  }

  return view;
};

const firstPage = applyTodosQuery(todos, { order: 'asc', sortBy: 'title' }).data;
// The summary counts completed todos on every page, not only the first one
const completedCount = todos.filter((t) => t.completed).length;
const totalCount = todos.length;

beforeEach(() => {
  vi.spyOn(todosApi, 'getAll').mockImplementation(applyFilters);
  vi.spyOn(todosApi, 'create').mockResolvedValue({
    completed: false,
    description: '',
    id: 'new-id',
    title: '',
  });
  vi.spyOn(todosApi, 'update').mockImplementation((id, data) =>
    Promise.resolve({
      completed: false,
      description: '',
      id,
      title: '',
      ...data,
    }),
  );
  vi.spyOn(todosApi, 'delete').mockResolvedValue();
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('<Home /> page — unauthenticated', () => {
  describe('negative cases', () => {
    it('does not render the todo list when unauthenticated', async () => {
      await renderHome({ authenticated: false });

      expect(screen.queryByRole('article')).not.toBeInTheDocument();
      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    });
  });

  describe('positive cases', () => {
    it('shows the welcome heading and asks the user to sign in or create an account', async () => {
      await renderHome({ authenticated: false });

      expect(screen.getByRole('heading', { level: 1, name: /welcome to todoai/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
      expect(screen.getByRole('link', { name: /create account/i })).toHaveAttribute('href', '/register');
    });
  });
});

describe('<Home /> page — authenticated', () => {
  describe('negative cases', () => {
    it('rejects an empty title and does not add a todo', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.click(screen.getByRole('button', { name: /add task/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(/title is required/i);
      expect(screen.getByText(new RegExp(`${completedCount} of ${totalCount} completed`))).toBeInTheDocument();
    });

    it('shows an error message when fetching fails', async () => {
      vi.mocked(todosApi.getAll).mockRejectedValue(new Error('Network error'));
      const store = configureStore({ reducer: { auth: authReducer, todos: todosReducer } });
      store.dispatch(sessionRestored({ token: 'test-token', user: { email: 'a@b.com' } }));

      render(
        <Provider store={store}>
          <MemoryRouter>
            <Home />
          </MemoryRouter>
        </Provider>,
      );

      await waitFor(() => {
        expect(screen.getByText(/Please refresh the page/i)).toBeInTheDocument();
      });
    });

    it('shows the retry button in the error block when fetching fails', async () => {
      vi.mocked(todosApi.getAll).mockRejectedValue(new Error('Network error'));
      const store = configureStore({ reducer: { auth: authReducer, todos: todosReducer } });
      store.dispatch(sessionRestored({ token: 'test-token', user: { email: 'a@b.com' } }));

      render(
        <Provider store={store}>
          <MemoryRouter>
            <Home />
          </MemoryRouter>
        </Provider>,
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
      });
    });

    it('does not say "no tasks yet" when a search matches nothing', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.type(screen.getByRole('searchbox'), 'definitely-no-match-zzz');
      await waitFor(() => expect(screen.queryAllByRole('article')).toHaveLength(0));

      expect(screen.queryByText(/no tasks yet/i)).not.toBeInTheDocument();
    });
  });

  describe('positive cases', () => {
    it('renders the heading and the "X of Y completed" summary', async () => {
      await renderHome();

      expect(screen.getByRole('heading', { level: 1, name: /my tasks/i })).toBeInTheDocument();
      expect(screen.getByText(new RegExp(`${completedCount} of ${totalCount} completed`))).toBeInTheDocument();
    });

    it('renders the first page of todos (default limit = 10)', async () => {
      await renderHome();

      expect(screen.getAllByRole('article')).toHaveLength(10);
    });

    it('filters todos by title via the search field', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.type(screen.getByRole('searchbox'), 'storybook');
      const cards = await screen.findAllByRole('article');

      expect(cards).toHaveLength(1);
      expect(within(cards[0]).getByRole('link', { name: 'Storybook integration' })).toBeInTheDocument();
    });

    it('does not match a term that only appears in a todo description', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.type(screen.getByRole('searchbox'), 'zustand');
      await waitFor(() => expect(screen.queryAllByRole('article')).toHaveLength(0));

      expect(screen.getByText(/no tasks match your search/i)).toBeInTheDocument();
    });

    it('shows the empty state when no todos match the search', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.type(screen.getByRole('searchbox'), 'definitely-no-match-zzz');
      await waitFor(() => expect(screen.queryAllByRole('article')).toHaveLength(0));

      expect(screen.getByText(/no tasks match your search/i)).toBeInTheDocument();
    });

    it('shows "no tasks yet" instead of the search message when the list is empty and no query is set', async () => {
      mockServerTodos([]);
      await renderHome({ waitForTodos: false });

      expect(await screen.findByText('No tasks yet. Add the first one above.')).toBeInTheDocument();
      expect(screen.queryByText(/no tasks match your search/i)).not.toBeInTheDocument();
    });

    it('treats a whitespace-only query as no query when the list is empty', async () => {
      const user = userEvent.setup();
      mockServerTodos([]);
      await renderHome({ waitForTodos: false });
      await screen.findByText('No tasks yet. Add the first one above.');

      await user.type(screen.getByRole('searchbox'), '   ');

      expect(await screen.findByText('No tasks yet. Add the first one above.')).toBeInTheDocument();
      expect(screen.queryByText(/no tasks match your search/i)).not.toBeInTheDocument();
    });

    it('paginates: page 2 shows the remaining todos', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.click(screen.getByRole('button', { name: 'Page 2' }));
      const remaining = await screen.findAllByRole('article');

      expect(remaining).toHaveLength(totalCount - 10);
    });

    it('hides pagination once "Per page" is large enough to fit everything', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.click(screen.getByRole('button', { name: /filters/i }));
      await user.selectOptions(screen.getByLabelText('Per page'), '50');

      const all = await screen.findAllByRole('article');
      expect(all).toHaveLength(totalCount);
      expect(screen.queryByRole('navigation', { name: /pagination/i })).not.toBeInTheDocument();
    });

    it('starts with the filters accordion collapsed and opens it on click', async () => {
      const user = userEvent.setup();
      await renderHome();

      const trigger = screen.getByRole('button', { name: /filters/i });
      expect(trigger).toHaveAttribute('aria-expanded', 'false');

      await user.click(trigger);

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByLabelText('Sort by')).toBeInTheDocument();
      expect(screen.getByLabelText('Order')).toBeInTheDocument();
      expect(screen.getByLabelText('Per page')).toBeInTheDocument();
    });

    it('reorders the list when order changes to desc', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.click(screen.getByRole('button', { name: /filters/i }));
      await user.selectOptions(screen.getByLabelText('Order'), 'desc');

      const descFirstTitle = applyTodosQuery(todos, { order: 'desc', sortBy: 'title' }).data[0].title;
      const cards = await screen.findAllByRole('article');

      expect(within(cards[0]).getByRole('link', { name: descFirstTitle })).toBeInTheDocument();
    });

    it('resets to the first page when the search query changes', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.click(screen.getByRole('button', { name: 'Page 2' }));
      await screen.findAllByRole('article');

      await user.type(screen.getByRole('searchbox'), 'a');
      await screen.findAllByRole('article');

      expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    });

    it('every visible todo card has links pointing to its detail page', async () => {
      await renderHome();

      screen.getAllByRole('article').forEach((card) => {
        const titleLink = within(card).getAllByRole('link')[0];
        expect(titleLink).toHaveAttribute('href', expect.stringMatching(/^\/todo\/[\w-]+$/));
      });
    });

    it('toggling a todo status updates the completion summary', async () => {
      const user = userEvent.setup();
      await renderHome();

      const openCard = screen
        .getAllByRole('article')
        .find((card) => within(card).queryByRole('button', { name: /mark as done/i })) as HTMLElement;

      await user.click(within(openCard).getByRole('button', { name: /mark as done/i }));

      expect(screen.getByText(new RegExp(`${completedCount + 1} of ${totalCount} completed`))).toBeInTheDocument();
      expect(within(openCard).getByRole('button', { name: /mark as to do/i })).toBeInTheDocument();
    });

    it('toggling the same todo twice restores the original completion summary', async () => {
      const user = userEvent.setup();
      await renderHome();

      const openCard = screen
        .getAllByRole('article')
        .find((card) => within(card).queryByRole('button', { name: /mark as done/i })) as HTMLElement;

      await user.click(within(openCard).getByRole('button', { name: /mark as done/i }));
      await user.click(within(openCard).getByRole('button', { name: /mark as to do/i }));

      expect(screen.getByText(new RegExp(`${completedCount} of ${totalCount} completed`))).toBeInTheDocument();
    });

    it('renders the "Add a task" form at the top with title and description fields', async () => {
      await renderHome();

      expect(screen.getByRole('heading', { level: 2, name: /add a task/i })).toBeInTheDocument();
      expect(screen.getByLabelText('Title')).toBeInTheDocument();
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /add task/i })).toBeInTheDocument();
    });

    it('adds a new todo optimistically and shows it in the list', async () => {
      const user = userEvent.setup();
      vi.mocked(todosApi.create).mockResolvedValue({
        completed: false,
        description: 'fresh todo',
        id: 'new-real-id',
        title: 'AAA Brand new task',
      });
      await renderHome();

      await user.type(screen.getByLabelText('Title'), 'AAA Brand new task');
      await user.type(screen.getByLabelText('Description'), 'fresh todo');
      await user.click(screen.getByRole('button', { name: /add task/i }));

      expect(screen.getByText(new RegExp(`${completedCount} of ${totalCount + 1} completed`))).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'AAA Brand new task' })).toBeInTheDocument();
    });

    it('preserves the typed title when the API response returns an empty title', async () => {
      const user = userEvent.setup();
      vi.mocked(todosApi.create).mockResolvedValue({
        completed: false,
        description: '',
        id: 'new-real-id',
        title: '',
      });
      await renderHome();

      await user.type(screen.getByLabelText('Title'), 'AAA Preserved title');
      await user.click(screen.getByRole('button', { name: /add task/i }));

      expect(await screen.findByRole('link', { name: 'AAA Preserved title' })).toBeInTheDocument();
    });

    it('clears the form fields after a successful submit', async () => {
      const user = userEvent.setup();
      await renderHome();

      await user.type(screen.getByLabelText('Title'), 'AAA Cleared after submit');
      await user.click(screen.getByRole('button', { name: /add task/i }));

      expect(screen.getByLabelText('Title')).toHaveValue('');
      expect(screen.getByLabelText('Description')).toHaveValue('');
    });

    it('shows the preloader while the initial fetch is pending', () => {
      vi.mocked(todosApi.getAll).mockReturnValue(
        new Promise(() => {
          return;
        }),
      );
      const store = configureStore({ reducer: { auth: authReducer, todos: todosReducer } });
      store.dispatch(sessionRestored({ token: 'test-token', user: { email: 'a@b.com' } }));

      render(
        <Provider store={store}>
          <MemoryRouter>
            <Home />
          </MemoryRouter>
        </Provider>,
      );

      expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument();
    });

    it('dispatches clearErrors and re-fetches todos when the retry button is clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(todosApi.getAll).mockRejectedValue(new Error('Network error'));
      const store = configureStore({ reducer: { auth: authReducer, todos: todosReducer } });
      store.dispatch(sessionRestored({ token: 'test-token', user: { email: 'a@b.com' } }));
      const dispatchSpy = vi.spyOn(store, 'dispatch');

      render(
        <Provider store={store}>
          <MemoryRouter>
            <Home />
          </MemoryRouter>
        </Provider>,
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
      });

      const getAllCallsBefore = vi.mocked(todosApi.getAll).mock.calls.length;

      await user.click(screen.getByRole('button', { name: /retry/i }));

      const dispatchedTypes = dispatchSpy.mock.calls.flatMap(([action]) =>
        typeof action === 'object' && 'type' in action ? [(action as { type: string }).type] : [],
      );

      expect(dispatchedTypes).toContain('errors/clearErrors');
      expect(vi.mocked(todosApi.getAll).mock.calls.length).toBeGreaterThan(getAllCallsBefore);
    });

    it('hides the error block and shows todos after a successful retry', async () => {
      const user = userEvent.setup();
      vi.mocked(todosApi.getAll).mockRejectedValueOnce(new Error('Network error')).mockImplementation(applyFilters);
      const store = configureStore({ reducer: { auth: authReducer, todos: todosReducer } });
      store.dispatch(sessionRestored({ token: 'test-token', user: { email: 'a@b.com' } }));

      render(
        <Provider store={store}>
          <MemoryRouter>
            <Home />
          </MemoryRouter>
        </Provider>,
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /retry/i }));

      await screen.findAllByRole('article');
      expect(screen.queryByText(/Please refresh the page/i)).not.toBeInTheDocument();
    });
  });
});

describe('<Home /> page — delete from the list', () => {
  const firstTodo = firstPage[0];

  const openDeleteConfirmation = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
    const firstCard = screen.getAllByRole('article')[0];
    await user.click(within(firstCard).getByRole('button', { name: /^Delete ".+"$/ }));

    return screen.getByRole('dialog', { name: /are you sure you want to delete\?/i });
  };

  describe('negative cases', () => {
    it('does not delete the todo when the confirmation is cancelled', async () => {
      const user = userEvent.setup();
      await renderHome();

      const dialog = await openDeleteConfirmation(user);
      await user.click(within(dialog).getByRole('button', { name: /cancel/i }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(todosApi.delete).not.toHaveBeenCalled();
      expect(screen.getByRole('link', { name: firstTodo.title })).toBeInTheDocument();
    });

    it('does not delete the todo before the user confirms', async () => {
      const user = userEvent.setup();
      await renderHome();

      await openDeleteConfirmation(user);

      expect(todosApi.delete).not.toHaveBeenCalled();
    });

    it('does not refetch the list when the delete request fails', async () => {
      const user = userEvent.setup();
      vi.mocked(todosApi.delete).mockRejectedValue(new Error('Network error'));
      await renderHome();
      const getAllCallsBefore = vi.mocked(todosApi.getAll).mock.calls.length;

      const dialog = await openDeleteConfirmation(user);
      await user.click(within(dialog).getByRole('button', { name: /^delete$/i }));

      expect(await screen.findByRole('link', { name: firstTodo.title })).toBeInTheDocument();
      expect(vi.mocked(todosApi.getAll).mock.calls.length).toBe(getAllCallsBefore);
    });
  });

  describe('positive cases', () => {
    it('opens the confirmation modal when a todo delete button is clicked', async () => {
      const user = userEvent.setup();
      await renderHome();

      const dialog = await openDeleteConfirmation(user);

      expect(within(dialog).getByText(/this action cannot be undone/i)).toBeInTheDocument();
    });

    it('deletes the todo and removes it from the list after confirming', async () => {
      const user = userEvent.setup();
      mockServerTodos(todos);
      await renderHome();

      const dialog = await openDeleteConfirmation(user);
      await user.click(within(dialog).getByRole('button', { name: /^delete$/i }));

      expect(todosApi.delete).toHaveBeenCalledWith(firstTodo.id);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: firstTodo.title })).not.toBeInTheDocument();
      expect(screen.getByText(new RegExp(`of ${totalCount - 1} completed`))).toBeInTheDocument();
    });

    it('moves back one page when the last todo of the last page is deleted', async () => {
      const user = userEvent.setup();
      mockServerTodos(todos.slice(0, 11));
      await renderHome();

      await user.click(screen.getByRole('button', { name: 'Page 2' }));
      await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
      const dialog = await openDeleteConfirmation(user);
      await user.click(within(dialog).getByRole('button', { name: /^delete$/i }));

      await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(10));
      expect(screen.queryByText(/no tasks match your search/i)).not.toBeInTheDocument();
    });

    it('refetches the current page after a delete so the list is refilled', async () => {
      const user = userEvent.setup();
      mockServerTodos(todos);
      await renderHome();

      const dialog = await openDeleteConfirmation(user);
      await user.click(within(dialog).getByRole('button', { name: /^delete$/i }));

      await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(10));
    });

    it('refetches with the current search query when search changes while delete is pending', async () => {
      const user = userEvent.setup();
      let serverTodos = [...todos];
      let resolveDelete: (() => void) | undefined;

      vi.mocked(todosApi.getAll).mockImplementation((filters) => applyFiltersTo(serverTodos, filters));
      vi.mocked(todosApi.delete).mockImplementation(
        (id) =>
          new Promise<void>((resolve) => {
            resolveDelete = (): void => {
              serverTodos = serverTodos.filter((t) => t.id !== id);
              resolve();
            };
          }),
      );

      await renderHome();

      const dialog = await openDeleteConfirmation(user);
      await user.click(within(dialog).getByRole('button', { name: /^delete$/i }));

      await user.type(screen.getByRole('searchbox'), 'storybook');
      await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));

      const callsBeforeResolve = vi.mocked(todosApi.getAll).mock.calls.length;

      await act(async () => {
        resolveDelete?.();
        await Promise.resolve();
      });

      await waitFor(() => expect(vi.mocked(todosApi.getAll).mock.calls.length).toBeGreaterThan(callsBeforeResolve));

      const lastCallFilters = vi.mocked(todosApi.getAll).mock.calls.at(-1)?.[0];
      expect(lastCallFilters?.query).toBe('storybook');

      const cards = screen.getAllByRole('article');
      expect(cards).toHaveLength(1);
      expect(within(cards[0]).getByRole('link', { name: 'Storybook integration' })).toBeInTheDocument();
    });

    it('refetches with the current sort order when order changes while delete is pending', async () => {
      const user = userEvent.setup();
      let serverTodos = [...todos];
      let resolveDelete: (() => void) | undefined;

      vi.mocked(todosApi.getAll).mockImplementation((filters) => applyFiltersTo(serverTodos, filters));
      vi.mocked(todosApi.delete).mockImplementation(
        (id) =>
          new Promise<void>((resolve) => {
            resolveDelete = (): void => {
              serverTodos = serverTodos.filter((t) => t.id !== id);
              resolve();
            };
          }),
      );

      await renderHome();

      const dialog = await openDeleteConfirmation(user);
      await user.click(within(dialog).getByRole('button', { name: /^delete$/i }));

      await user.click(screen.getByRole('button', { name: /filters/i }));
      await user.selectOptions(screen.getByLabelText('Order'), 'desc');

      const callsBeforeResolve = vi.mocked(todosApi.getAll).mock.calls.length;

      await act(async () => {
        resolveDelete?.();
        await Promise.resolve();
      });

      await waitFor(() => expect(vi.mocked(todosApi.getAll).mock.calls.length).toBeGreaterThan(callsBeforeResolve));

      const lastCallFilters = vi.mocked(todosApi.getAll).mock.calls.at(-1)?.[0];
      expect(lastCallFilters?.order).toBe('desc');
    });

    it('uses current store filters when moving off the last item on page 2 while delete is pending', async () => {
      const user = userEvent.setup();
      let serverTodos = todos.slice(0, 11);
      let resolveDelete: (() => void) | undefined;

      vi.mocked(todosApi.getAll).mockImplementation((filters) => applyFiltersTo(serverTodos, filters));
      vi.mocked(todosApi.delete).mockImplementation(
        (id) =>
          new Promise<void>((resolve) => {
            resolveDelete = (): void => {
              serverTodos = serverTodos.filter((t) => t.id !== id);
              resolve();
            };
          }),
      );

      const store = configureStore({ reducer: { auth: authReducer, todos: todosReducer } });
      store.dispatch(sessionRestored({ token: 'test-token', user: { email: 'a@b.com' } }));

      render(
        <Provider store={store}>
          <MemoryRouter>
            <Home />
          </MemoryRouter>
        </Provider>,
      );

      await screen.findAllByRole('article');
      await user.click(screen.getByRole('button', { name: 'Page 2' }));
      await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));

      const dialog = await openDeleteConfirmation(user);
      await user.click(within(dialog).getByRole('button', { name: /^delete$/i }));

      act(() => {
        store.dispatch(setOffset(0));
      });
      await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(10));

      const callsBeforeResolve = vi.mocked(todosApi.getAll).mock.calls.length;

      await act(async () => {
        resolveDelete?.();
        await Promise.resolve();
      });

      await waitFor(() => expect(vi.mocked(todosApi.getAll).mock.calls.length).toBeGreaterThan(callsBeforeResolve));

      const lastCallFilters = vi.mocked(todosApi.getAll).mock.calls.at(-1)?.[0];
      expect(lastCallFilters?.offset).toBe(0);
      expect(screen.getAllByRole('article')).toHaveLength(10);
    });
  });
});
