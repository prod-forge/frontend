# Changelog

## [1.2.1](https://github.com/prod-forge/frontend/compare/v1.2.0...v1.2.1) (2026-12-27)

### Bug Fixes

- **core:** decrement total only when removing a failed optimistic todo ([#72](https://github.com/prod-forge/frontend/issues/72)) ([a96482f](https://github.com/prod-forge/frontend/commit/a96482fdaa55b7c5e1782a06bea3ee23536ac876)), closes [#67](https://github.com/prod-forge/frontend/issues/67)
- **core:** ignore stale todo detail responses after navigation or logout ([#74](https://github.com/prod-forge/frontend/issues/74)) ([3a32805](https://github.com/prod-forge/frontend/commit/3a3280568a3336cabab24fd6f5855dda0ee60ca8)), closes [#66](https://github.com/prod-forge/frontend/issues/66)
- **core:** ignore stale todo pages after a new search or logout ([#76](https://github.com/prod-forge/frontend/issues/76)) ([5f084ab](https://github.com/prod-forge/frontend/commit/5f084ab96c87dbf5ba0e090f0912c74588f2dd30)), closes [#65](https://github.com/prod-forge/frontend/issues/65)
- **ui-web:** persist theme in localStorage only after user toggle ([#73](https://github.com/prod-forge/frontend/issues/73)) ([ba634c7](https://github.com/prod-forge/frontend/commit/ba634c743f5faf308a3ac13aa5667462a4f1aeaf)), closes [#71](https://github.com/prod-forge/frontend/issues/71)
- **ui-web:** show edit buttons on touch screens ([#75](https://github.com/prod-forge/frontend/issues/75)) ([f2c7124](https://github.com/prod-forge/frontend/commit/f2c7124abd05dffee7ce411afbe99cff338b51c4)), closes [#70](https://github.com/prod-forge/frontend/issues/70)

# [1.2.0](https://github.com/prod-forge/frontend/compare/v1.1.0...v1.2.0) (2026-12-12)

### Bug Fixes

- **core:** enforce the 254 character email limit in the auth schema ([#41](https://github.com/prod-forge/frontend/issues/41)) ([9410a64](https://github.com/prod-forge/frontend/commit/9410a640f54304d2354fbfa9250ce60665217818))
- **core:** ignore stale fetchTodos responses ([#36](https://github.com/prod-forge/frontend/issues/36)) ([07ec5a5](https://github.com/prod-forge/frontend/commit/07ec5a5d44fdcc8772a9866aeb1e9c52386c3f7e)), closes [#26](https://github.com/prod-forge/frontend/issues/26)
- **core:** type Todo.description as string | null ([#53](https://github.com/prod-forge/frontend/issues/53)) ([14dd3e5](https://github.com/prod-forge/frontend/commit/14dd3e5904e23b668ffa17d79c9577363dddfe60)), closes [#3](https://github.com/prod-forge/frontend/issues/3)
- count completed todos across all pages in the list summary ([#32](https://github.com/prod-forge/frontend/issues/32)) ([f53f556](https://github.com/prod-forge/frontend/commit/f53f5561977594fe7dfe8c00599459af8e775efc))
- **mobile-client:** clear the errors when Retry is pressed on the todo detail screen ([#39](https://github.com/prod-forge/frontend/issues/39)) ([d2d8406](https://github.com/prod-forge/frontend/commit/d2d840651f5d8512f6e1d30e4a008dea0ec37766))
- **mobile-client:** pass autoComplete hints to the auth fields ([#21](https://github.com/prod-forge/frontend/issues/21)) ([a6cffd9](https://github.com/prod-forge/frontend/commit/a6cffd95df037f9e1c6021db286895f2d44fb378))
- remove the dead `instanceof Error` branch in the error middleware ([#22](https://github.com/prod-forge/frontend/issues/22)) ([f06785d](https://github.com/prod-forge/frontend/commit/f06785da55de1fe12bf4465ea00b2d13d6112f83)), closes [#17](https://github.com/prod-forge/frontend/issues/17)
- **ui-web:** associate inline editor errors with their fields ([#31](https://github.com/prod-forge/frontend/issues/31)) ([b5ce41b](https://github.com/prod-forge/frontend/commit/b5ce41b9707be90bf44d9aea2b32c953407fe866))
- **ui-web:** hide decorative icons from screen readers ([#51](https://github.com/prod-forge/frontend/issues/51)) ([5bdf749](https://github.com/prod-forge/frontend/commit/5bdf7490f0347e4a1da84e4905f73ad4ac903b4e)), closes [#46](https://github.com/prod-forge/frontend/issues/46)
- **ui-web:** include the todo title in the delete button's accessible name ([#33](https://github.com/prod-forge/frontend/issues/33)) ([53b2c90](https://github.com/prod-forge/frontend/commit/53b2c902aa7f18877300892ca0bb74692daf1023))
- **ui-web:** set displayName on the remaining components ([#54](https://github.com/prod-forge/frontend/issues/54)) ([82c8df3](https://github.com/prod-forge/frontend/commit/82c8df3f0a5006bc712a63442a02c1e882a5bb76)), closes [#4](https://github.com/prod-forge/frontend/issues/4)
- **ui-web:** skip onSubmit when an inline edit leaves the value unchanged ([#40](https://github.com/prod-forge/frontend/issues/40)) ([79def14](https://github.com/prod-forge/frontend/commit/79def147c237589c6ea5f35e574ee222dada498d))
- **web-client:** leave the todo detail page only after the delete succeeds ([#23](https://github.com/prod-forge/frontend/issues/23)) ([cba3939](https://github.com/prod-forge/frontend/commit/cba393976bb6e35699f2b5c8b147fc4ab2e319ba)), closes [#19](https://github.com/prod-forge/frontend/issues/19)
- **web-client:** show a no-tasks-yet empty state on Home when no search is set ([#35](https://github.com/prod-forge/frontend/issues/35)) ([749c1a9](https://github.com/prod-forge/frontend/commit/749c1a99f83f6e3c3afc129dab2ffe37c08a35ff))

# [1.1.0](https://github.com/prod-forge/frontend/compare/v1.0.0...v1.1.0) (2026-11-09)

### Bug Fixes

- **a11y:** put the visible text into the names of Prev and the status toggle ([0c3e88a](https://github.com/prod-forge/frontend/commit/0c3e88a959d4342aa32388b43a7caea0f2154978))
- **ci:** sync assets under the assets/ prefix that CloudFront reads ([6173931](https://github.com/prod-forge/frontend/commit/617393128cfd6b585808ae41c7175dfbb2636ce9))
- make the Claude deny hooks actually deny ([8925e32](https://github.com/prod-forge/frontend/commit/8925e32a57817eda81d4610396654a5cde69f160))
- **mobile-client:** install the @sentry/react-native version Expo SDK 58 expects ([69bf7b1](https://github.com/prod-forge/frontend/commit/69bf7b140146d72c1d395eefb0694221838432b9))
- **mobile-client:** keep sendDefaultPii explicit under the Sentry 8.28 types ([c8806c4](https://github.com/prod-forge/frontend/commit/c8806c4144c55050ce3afda62f34d13a7e15fba4))
- paste over-limit descriptions in ui-web tests instead of typing them ([89fce8b](https://github.com/prod-forge/frontend/commit/89fce8b4de446856d903e1dd83552a3f9dc41519))
- **ui-web:** drop aria-pressed from the status toggle whose name changes ([d3dc9a0](https://github.com/prod-forge/frontend/commit/d3dc9a071467701fccf7ea65251f54d97109ca29))
- **ui-web:** remove the forgot password form from the login form ([d5e89a8](https://github.com/prod-forge/frontend/commit/d5e89a89a91f1ad633a6f8fc64e5ba472d0671fc))
- **ui-web:** trap focus in the modal and return it to the opener ([26be9e8](https://github.com/prod-forge/frontend/commit/26be9e8563a2f67b83a67dd14394932a3a66180a))
- **web-client:** mask all text in Sentry Replay ([9b97cdf](https://github.com/prod-forge/frontend/commit/9b97cdff64ec3c46419d452684fb4574ce5d371a))

### Features

- **web-client:** show a not found page for unknown paths ([404256c](https://github.com/prod-forge/frontend/commit/404256c9adf4dd7cfb71705902c0f896d8a09dbc))

## 1.0.0 (2026-11-04)

First published version of the Prod Forge frontend: a React web client, an Expo mobile client and the shared packages
they are built from. Earlier tags (`v1.1.0` to `v1.2.2`, May 2026) were local scaffolding iterations that were never
pushed; their content is folded into this release. Requires backend `1.0.0`: the client logs in against the backend,
sends the issued JWT and relies on its pagination, validation limits and error codes.

### Web client

- Todo list with offset pagination and "load more", create, edit and delete, including delete from the list view.
- Login against the backend with the issued JWT, todos are cleared on logout.
- Route-level code splitting, web vitals reported to Sentry, Content Security Policy shared with CloudFront.
- Sentry error reporting with a hashed user id instead of the email; source maps are uploaded to Sentry and kept out of
  the public bucket.
- Production builds fail without an absolute `VITE_API_BASE_URL`; the dev server proxies the API to the local backend.

### Mobile client

- Expo SDK 58 app (iOS and Android) on the shared core and design tokens, with stable "load more" offsets.

### Shared packages

- `core`: platform-neutral `configureCore`, async auth hydration, `fetchMoreTodos` that appends the next page and tracks
  the server offset, error mapping aligned with the backend contract (including bodies without a trace id), no
  reporting of silent and not-found rejections.
- `design-tokens`: color, shadow and base tokens built with Style Dictionary for web and mobile.
- `styles-web`: Tailwind CSS v4 setup shared by the web client and the UI library.
- `ui-web`: component library with Storybook, visual and accessibility tests.
- `test-data`: one source of seed data for unit, e2e and visual tests, with backend-compatible search and sorting.

### Quality gates

- ESLint config mirroring `@rockpack/codestyle`, Prettier, knip, cspell, Husky with lint-staged and commitlint.
- The `commit-msg` hook rejects AI attribution trailers.
- Vitest unit tests, Playwright e2e tests, visual regression and accessibility tests.

### CI/CD

- CI workflow with lint, knip, unit, e2e, visual and accessibility tests and a build, kept disabled on purpose (see
  the roadmap).
- CD on `v*` tags: assets and web client to S3, CloudFront invalidation, rollback with a validated version input.
- AWS role, CloudFront distribution and bucket names come from terraform outputs; Sentry build variables are passed to
  the build; Node.js 24.21.0.

### Documentation

- 17-chapter frontend guide, from repository strategy to the mobile client.
- Agent docs in `.claude/docs`, `.env.example` templates for both clients, roadmap, contributing guide, MIT license.
