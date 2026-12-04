# DSH workspace summary

<p align="center">
  <img src="docs/preview.svg" alt="DSH workspace summary: session digests, session statistics, and token usage" width="1000" />
</p>

<p align="center"><strong>Turn a workspace's sessions into one reviewable summary.</strong></p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-workspace-summary"><img src="https://img.shields.io/badge/npm-0.1.8%20pending-247C78?logo=npm&amp;logoColor=white" alt="npm 0.1.8 pending" /></a>
  <a href="docs/compatibility.md"><img src="https://img.shields.io/badge/DSH-0.2.2--rc.5%20Web-153B3C?logo=deepseek&amp;logoColor=white" alt="DSH 0.2.2-rc.5 Web" /></a>
  <a href="https://github.com/yjhmelody/dsh-workspace-summary/actions/workflows/ci.yml"><img src="https://github.com/yjhmelody/dsh-workspace-summary/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-EAB45C" alt="MIT" /></a>
  <a href="docs/compatibility.md"><img src="https://img.shields.io/badge/Node-%3E%3D24.9-339933?logo=nodedotjs&amp;logoColor=white" alt="Node.js >=24.9" /></a>
  <a href="docs/compatibility.md"><img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript 7" /></a>
  <a href="docs/compatibility.md"><img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&amp;logoColor=white" alt="React 18" /></a>
  <a href="https://github.com/yjhmelody/dsh-workspace-summary"><img src="https://img.shields.io/badge/GitHub-yjhmelody%2Fdsh--workspace--summary-181717?logo=github&amp;logoColor=white" alt="GitHub" /></a>
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#install">Install</a> ·
  <a href="#use-it">Usage</a> ·
  <a href="#session-statistics-and-token-usage">Stats</a> ·
  <a href="docs/compatibility.md">Compatibility</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="README.md">中文</a>
</p>

A DSH Web-client plugin that adds **Workspace summary** to the left sidebar. It condenses every session in one workspace into a single reviewable page: each session's latest request and latest result, message and tool-call counts, the workspace files its tools touched, and whole-session statistics plus token usage. The workspace header sums the same figures.

Everything is read locally in the browser from Session event windows and Host projections. The plugin makes no model request, stores nothing, and needs no configuration.

Package `dsh-workspace-summary` · Repository [yjhmelody/dsh-workspace-summary](https://github.com/yjhmelody/dsh-workspace-summary) · UI languages: English / Simplified Chinese.

## Features

- **Session digest**: latest request and result, message/tool counts, tool errors, and touched files.
- **Complete history, no hard cap**: read the newest window first, then **Load older** page by page or **Load all** at once; loading can be stopped.
- **Session statistics**: turns, steps, model time, tool time, first-token latency (TTFT), and decode speed.
- **Token usage**: uncached input, cache reads, cache writes, output, and cache-hit rate.
- **Workspace totals**: sums sessions with available statistics and labels coverage as **Statistics from N/M sessions**.
- **Persistent page state**: selected workspace, built digests, file pages, and loading progress survive panel switches for the plugin lifetime.
- **Local, no model**: reads only Session event windows and Host projections; `session-stats` / `token-meter` are type-only imports.
- **Publishable**: MIT license, npm name `dsh-workspace-summary`, with `prepack` / `prepublishOnly` checks.

## Use it


1. In the left sidebar, choose **Workspace summary** (above the session browser).
2. Pick a workspace in the toolbar.
3. Choose **Build summary**. Sessions are read one at a time; **Stop** cancels the run.
4. Copy the result as Markdown, or choose **Open in new session** to drop the digest into a new session draft for further rewriting.
5. Choose **Load older** to page through earlier events, or **Load all** to fetch every remaining page at once; while loading, the button becomes **Stop loading**. Use **Show more files** / **Show fewer files** to page the file list.
6. Read the **Workspace statistics** block for token usage, cache hit, turns/steps, model/tool time, TTFT, and decode speed; every card carries the same figures for its session. Statistics load automatically and do not require a built digest.

Card actions open the session, re-read it, or retry a failed read. A badge marks a session that changed after it was read. The selected workspace, built digests, file pages, and older-event cursor persist while the plugin stays loaded, including across panel switches.

## What it reads and skips

- Reads the newest event window of each non-blank session in the selected workspace; **Load older** pages one at a time, and **Load all** fetches the rest in one run. No eight-page cap.
- Skips archived sessions, subagent-origin sessions, and the provisional blank session.
- Extracts only readable text and tool metadata: latest human request, latest assistant text, user/assistant message counts, event count, tool calls, tool errors, and every workspace-relative file it can identify. Files are not truncated; cards page them eight at a time, and the Markdown copy includes every loaded file.
- Absolute paths outside the session's working directory are treated as shared tooling, not workspace context.
- Never reads attachments, secrets, or files themselves.

## Session statistics and token usage

- The figures come from the Host `sessionStats` and `tokenUsage` projections over the complete durable log, so paging, compaction, or opening only the newest window does not shrink them.
- Per-session: turns, steps, model time, tool time, first-token latency (TTFT, to 0.01s), and decode speed.
- Token usage: uncached input + cache reads + cache writes + output. Cache hit is the cache-read share of the three prompt-side buckets.
- The workspace total sums sessions that have values and labels its coverage as **Statistics from N/M sessions**; it never invents missing numbers.
- On opening, the page calls `ctx.sessions.refreshProjections()` for sessions without complete statistics; existing projections are reused without another request.
- `sessionStats` is excluded from Session-list summaries and needs one projection read; `tokenUsage` usually arrives with the summary. If neither is available, the card shows digest data only.

## Dependency split

- **Runtime**: React 18 and the DSH client APIs are provided by the host; this package has no npm `dependencies` or `peerDependencies`.
- **devDependencies**: DSH API/type packages, React types, TypeScript/tsdown/Vitest/oxlint/Lightning CSS, etc., used only for local build and tests.
- Why no `dependencies`: the compiled client is a host bundle, not a standalone React app. Adding React/DSH packages there would install a second copy or constrain the host's singleton versions.
- The compiled `lib/client.js` requires only `react` and `react/jsx-runtime`; packages such as `session-stats` and `token-meter` are type-only imports and leave no runtime import.

## Install

The published package can be installed from npm. Choose the host profile:

```sh
# Desktop
dsh plugin --profile desktop add dsh-workspace-summary@0.1.8

# Web
dsh plugin --profile web add dsh-workspace-summary@0.1.8
```

Restart DSH after installation. You can also open **Plugins → Add plugin** and enter the package name.

For local development, build once and install the directory:

```sh
pnpm install
pnpm build
```

- Local build: choose this directory in **Plugins → Add plugin**, or call the plugin manager tool `install_bundle` with this directory as the target.

`pnpm build` compiles the Host half to `lib/index.js` and the browser half to `lib/client.js`. The client file is wrapped for `window.__ModuleLoader__` with the package name as its loader id; React and `react/jsx-runtime` stay external and come from the DSH browser module table. `lib/` is generated and ignored by git, so a fresh checkout must build before installation.

## Publish

The repository ships [`.github/workflows/release.yml`](.github/workflows/release.yml). Pushing a `v*` tag that matches `package.json` runs `pnpm check` and publishes to npm with provenance.

First-time setup:

1. Create a **Granular Access Token** on npm with Read and write access, **Bypass 2FA** enabled, and the `dsh-workspace-summary` package in scope. Keep its expiry short.
2. Add the repository secret:
   ```bash
   gh secret set NPM_TOKEN --repo yjhmelody/dsh-workspace-summary
   ```
3. Bump the version, tag it, and push:
   ```bash
   npm version patch --no-git-tag-version
   VERSION=$(node -p "require('./package.json').version")
   git add package.json
   git commit -m "Release v$VERSION"
   git tag "v$VERSION"
   git push origin main --tags
   ```
4. Open the **Release** run in Actions and verify:
   ```bash
   npm view dsh-workspace-summary version
   ```

Without `NPM_TOKEN` the release fails. A tag that does not match `package.json` is rejected before publishing.

Manual publish (local session with 2FA):

```sh
npm login
npm publish --access public
```

`prepublishOnly` runs `npm run check` (types, lint, tests, build), and `prepack` guarantees `lib/` is inside the tarball. Use `npm pack --dry-run` to inspect the package. The current name is `dsh-workspace-summary`; confirm the npm account owns it before the first publish.

## Update and uninstall

Install the version matching your host, then restart DSH:

```sh
dsh plugin --profile desktop add dsh-workspace-summary@0.1.8
```

Remove:

```sh
dsh plugin --profile desktop remove dsh-workspace-summary
```

Web users replace `desktop` with `web`. The plugin writes no persistent data; built summaries and page state live only for the current plugin instance.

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
| `src/client/SessionCard.tsx` | One session card, file paging, and **Load older** |
| `src/client/extract.ts` | Pure event folding, older-page merge, path normalization, preview text, and the retained Session reads |
| `src/client/stats.ts` | Whole-session stats/token aggregation, cache hit, and formatting |
| `src/client/markdown.ts` | Copyable Markdown digest |
| `src/client/locales.ts` | Typed English/Chinese dictionaries |
| `src/client/digest.module.css` | Panel styles (CSS Modules) |
| `src/client/style-lifecycle.ts` | One stylesheet tag, removed when the bundle unmounts |
| `src/client/store.ts` | Selection, digests, file pages, and build progress for the plugin lifetime |
| `src/client/build.ts` | Batch build controller that survives panel unmounts |
| `src/client/constants.ts` | Batch and per-page file sizes |
| `tests/` | Vitest coverage for extraction, Markdown, and stats aggregation |
| `tsdown.config.ts` | Host ESM build plus the loader-wrapped CJS client build |
| `lib/` | Generated output (ignored) |
| `.nvmrc` | Development Node version (24.15.0) |
| `pnpm-workspace.yaml` | pnpm minimum-release-age exceptions |

## How it works

The browser half is a compiled client package. `tsdown` emits one CJS chunk wrapped as:

```js
window.__ModuleLoader__.load({ id: 'dsh-workspace-summary', factory: (require) => { ... return module.exports } })
```

The panel registers two slots:

- `sidebar.panellist` with id `workspace-context-digest` — the sidebar entry and icon.
- `main` with key `workspace-context-digest` — the page. It receives the standard `useWorkspaces`, `useSessions`, and `useSessionStatus` hooks.

When you build, the page retains each session through `ctx.sessions.using()`, folds the newest event window, and releases the session. **Load older** retains the session again, prepends one older page with `session.loadOlder()`, and merges only the new entries. Statistics come from `ctx.sessions.refreshProjections()` and are independent of the event window. Selection, digests, file pages, and build progress live in a module-level store, so leaving the panel does not lose them; a plugin reload or app restart resets the state.

## Notes

- The entry appears above the session browser, after the shipped Plugins and Schedules entries.
- The page follows the host theme tokens, locale, and sidebar width.
- Turning the bundle off removes both the sidebar entry and the panel.
- React stays on 18.x to match the DSH browser runtime; this update only moves the build/test toolchain.
- The digest is extractive, not a model-written summary. **Open in new session** is the hand-off point for an agent to rewrite it.
- Older events load page by page or in one **Load all** run; until they are loaded, the card says so instead of pretending the digest is complete. Very long sessions can take several reads, and loading can be stopped.
- Page state is per plugin instance: it survives panel and workspace switches, but not a plugin reload or app restart.
- Workspace statistics cover the current visible (non-archived, non-subagent) sessions and state their coverage; missing projections are omitted rather than estimated.

## Help and contributing

- [Report an issue](https://github.com/yjhmelody/dsh-workspace-summary/issues)
- [Compatibility](docs/compatibility.md)
- [Changelog](CHANGELOG.md)
- [中文 README](README.md)

## License

MIT. See [LICENSE](LICENSE).
