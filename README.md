# DSH workspace context digest

A DSH Web-client plugin that adds **Context digest** to the left sidebar. It condenses every session in one workspace into a single reviewable page: each session's latest request and latest result, message and tool-call counts, and the workspace files its tools touched.

Everything is extracted locally from the Session event window in the browser. The plugin makes no model request, stores nothing, and needs no configuration.

- Package: `@local/workspace-context-digest`
- Host: DSH Desktop / Web client (`dsh.client` platform `web`)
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

This is a local DSH bundle, not a published package. Install the directory itself:

- In DSH, open **Plugins → Add plugin** and choose this directory, or
- From an agent/session with the plugin manager tool, call `install_bundle` with this directory as the target.

There is no build step: the browser half is the plain `client.js` module that `dsh.client` loads. After installation the plugin appears in **Plugins** and contributes the sidebar entry.

## Develop

```sh
npm run check   # node --check for index.js and client.js
```

- Edit `client.js` for the page, icon, extraction, and locale dictionaries.
- Edit `locale/en.json` and `locale/zh.json` for the inventory title, description, and detail document.
- Edit `docs/DETAIL.md`, `docs/DETAIL.zh.md`, and `docs/preview.svg` for the plugin detail page illustration.
- Reload the bundle (disable/enable it in **Plugins**) or reload the Web page to pick up client changes. Reloading the bundle resets its in-page state.

The client half is intentionally one file: DSH loads it as a single dynamic module through `window.__ModuleLoader__`, so there are no local imports or bundler in the loop.

## How it works

The panel registers two slots:

- `sidebar.panellist` with id `workspace-context-digest` — the sidebar entry and icon.
- `main` with key `workspace-context-digest` — the page. It receives the standard `useWorkspaces`, `useSessions`, and `useSessionStatus` hooks.

When you build, the page retains each session through `ctx.sessions.using()`, pages the recent event window with `session.loadOlder()`, folds text and tool events, and releases the session. Nothing is persisted; the digests live in the page until it unmounts.

## Notes

- The entry appears above the session browser, after the shipped Plugins and Schedules entries.
- The page follows the host theme tokens, locale, and sidebar width.
- Turning the bundle off removes both the sidebar entry and the panel.
- The digest is extractive, not a model-written summary. **Open in new session** is the hand-off point for an agent to rewrite it.

## Layout

| Path | Purpose |
| --- | --- |
| `package.json` | Bundle manifest, `dsh.client` declaration, check script |
| `cordis.patch.yml` | Inserts the bundle row |
| `index.js` | Host half (no services; keeps the inventory entry) |
| `client.js` | Browser half: sidebar icon, panel, local event extraction, locales |
| `locale/*.json` | Plugin title, description, detail documents |
| `docs/` | Detail documents and their illustration |
| `icon.svg` | Plugin inventory icon |
| `CHANGELOG.md` | Release history |
