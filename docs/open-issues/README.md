# Open Issues

Deferred known problems, so they are not rediscovered (or silently "fixed") in every session. Each entry links the GitHub issue that tracks it. When a problem is fixed, remove its line in the same change.

## GitHub issues

- [#9](https://github.com/prod-forge/frontend/issues/9) — Show the `Retry-After` wait to the user when the API answers 429.
- [#10](https://github.com/prod-forge/frontend/issues/10) — Add a `size-limit` performance budget for the web client.
- [#11](https://github.com/prod-forge/frontend/issues/11) — Generate Linux visual snapshots for the Playwright suite.
- [#12](https://github.com/prod-forge/frontend/issues/12) — Deploy Storybook as a static site.
- [#25](https://github.com/prod-forge/frontend/issues/25) — Fix the contrast of text on primary and danger buttons in the dark theme.
- [#43](https://github.com/prod-forge/frontend/issues/43) — Ignore out-of-order `toggleTodo` responses so a quick double toggle cannot leave the wrong state.
- [#44](https://github.com/prod-forge/frontend/issues/44) — Refetch the current page after adding a todo on web Home.
- [#45](https://github.com/prod-forge/frontend/issues/45) — Debounce the web search before fetching todos.
- [#49](https://github.com/prod-forge/frontend/issues/49) — Fix the flaky mobile `todos.test.tsx` error banner test under parallel `test:cov`.
- [#65](https://github.com/prod-forge/frontend/issues/65) — Ignore stale `fetchMoreTodos` responses after a new search or a logout.
- [#66](https://github.com/prod-forge/frontend/issues/66) — Ignore stale `fetchTodoById` responses so an older todo cannot replace the open one.
- [#67](https://github.com/prod-forge/frontend/issues/67) — Do not decrement `total` twice when a failed add was already dropped from the list.
- [#68](https://github.com/prod-forge/frontend/issues/68) — Do not show a todo twice when its delete fails after a refetch.
- [#69](https://github.com/prod-forge/frontend/issues/69) — Refetch with the current filters after a delete on web Home.
- [#70](https://github.com/prod-forge/frontend/issues/70) — Show the edit buttons for the title and description on touch screens.
- [#71](https://github.com/prod-forge/frontend/issues/71) — Store the web theme only after the user chooses it.

## Without an issue

- [branch-protection.md](branch-protection.md) — `main` has no branch protection: no required checks or review, force pushes allowed; waits for CI to be enabled.
- [npm-audit-findings.md](npm-audit-findings.md) — `npm audit --omit=dev` reports 1 high, 23 moderate and 1 low finding, all transitive through dev servers, test runners and build tools; the proposed fixes are breaking downgrades.
- [e2e-coverage-below-threshold.md](e2e-coverage-below-threshold.md) — `test:e2e:cov` reports about 71% against the 80% threshold; predates the 2026-11-05 dependency upgrade.

## Format

One line per problem: the issue link, its title and, when the docs already describe it, a link to that note. A problem without an issue gets a short file in this folder: what is wrong, where, why it is deferred, and what a fix needs.
