# DSH workspace context digest

[简体中文](README.md) | English

A DSH Web-client plugin that adds **Context digest** to the left sidebar. It condenses every session in one workspace into a single reviewable page: each session's latest request and latest result, message and tool-call counts, and the workspace files its tools touched.

Everything is extracted locally from the Session event window in the browser. The plugin makes no model request, stores nothing, and needs no configuration.

- Package: `@local/dsh-workspace-context-digest`
- Runtime: DSH Desktop / Web client (`dsh.client`, platform `web`)
- Build: TypeScript 7, React 18 TSX, tsdown 0.23, Vitest 5, oxlint, CSS Modules via Lightning CSS
- UI languages: English, Simplified Chinese

## Use it

1. In the left sidebar, choose **Context digest** (above the session browser).
2. Pick a workspace in the toolbar.
3. Choose **Build digest**. Sessions are read one at a time; **Stop** cancels the run.
4. Copy the result as Markdown, or choose **Open in new session** to drop the digest into a new session draft for further rewriting.

Card actions open the session, re-read it, or retry a failed read. A badge marks a session that changed after it was read. Built digests stay in the page while you switch workspaces.

## What it reads and skips

- Reads the most recent event pages of each non-blank session in the selected workspace (up to eight pages, then marked as partial).
- Skips archived sessions, subagent-origin sessions, and the provisional blank session.
- Extracts only readable text and tool metadata: latest human request, latest assistant text, user/assistant message counts, tool calls, tool errors, and up to eight workspace-relative files per session. Absolute paths outside the session's working directory are treated as shared tooling, not workspace context.
- Never reads attachments, secrets, or files themselves.

## Install

This is a local DSH bundle. Build it once, then install the directory:

```sh
pnpm install
pnpm build
```

- In DSH, open **Plugins → Add plugin** and choose this directory, or
- From an agent/session with the plugin manager tool, call `install_bundle` with this directory as the target.

`pnpm build` compiles the Host half to `lib/index.js` and the browser half to `lib/client.js`. The client file is wrapped for `window.__ModuleLoader__` with the package name as its loader id; React and `react/jsx-runtime` stay external and come from the DSH browser module table. `lib/` is generated and ignored by git, so a fresh checkout must build before installation.

## Develop

### Node version

The repository pins Node `24.15.0` in [`.nvmrc`](.nvmrc) (the package requires `engines >=24.9.0`):

```sh
nvm install
nvm use
node -v   # v24.15.0
```

```sh
pnpm typecheck   # tsc --noEmit
pnpm lint        # oxlint --deny-warnings src tests
pnpm test        # vitest run
pnpm build       # tsdown
pnpm check       # typecheck + lint + test + build
```

After a rebuild, reload the bundle (disable/enable it in **Plugins**) or reload the Web page. Reloading the bundle resets the page's in-memory digests.

### Source layout

| Path | Purpose |
| --- | --- |
| `src/host/index.ts` | Host half; no services, keeps the inventory entry |
| `src/client/index.tsx` | Client entry: dictionaries, stylesheet, `main` and `sidebar.panellist` registrations |
| `src/client/DigestPage.tsx` | Page state machine: workspace choice, build/stop, per-session reads, copy/carry |
| `src/client/SessionCard.tsx` | One session card and its digest preview |
| `src/client/extract.ts` | Pure event folding, path normalization, preview text, and the one retained Session read |
| `src/client/markdown.ts` | Copyable Markdown digest |
| `src/client/locales.ts` | Typed English/Chinese dictionaries |
| `src/client/digest.module.css` | Panel styles (CSS Modules) |
| `src/client/style-lifecycle.ts` | One stylesheet tag, removed when the bundle unmounts |
| `tests/` | Vitest coverage for extraction and Markdown |
| `tsdown.config.ts` | Host ESM build plus the loader-wrapped CJS client build |
| `lib/` | Generated output (ignored) |
| `.nvmrc` | Development Node version (24.15.0) |
| `pnpm-workspace.yaml` | pnpm minimum-release-age exceptions |

## How it works

The browser half is a compiled client package. `tsdown` emits one CJS chunk wrapped as:

```js
window.__ModuleLoader__.load({ id: '@local/dsh-workspace-context-digest', factory: (require) => { ... return module.exports } })
```

The panel registers two slots:

- `sidebar.panellist` with id `workspace-context-digest` — the sidebar entry and icon.
- `main` with key `workspace-context-digest` — the page. It receives the standard `useWorkspaces`, `useSessions`, and `useSessionStatus` hooks.

When you build, the page retains each session through `ctx.sessions.using()`, pages the recent event window with `session.loadOlder()`, folds text and tool events with a pure function, and releases the session. Nothing is persisted; the digests live in the page until it unmounts.

## Notes

- The entry appears above the session browser, after the shipped Plugins and Schedules entries.
- The page follows the host theme tokens, locale, and sidebar width.
- Turning the bundle off removes both the sidebar entry and the panel.
- React stays on 18.x to match the DSH browser runtime; this update only moves the build/test toolchain.
- The digest is extractive, not a model-written summary. **Open in new session** is the hand-off point for an agent to rewrite it.
