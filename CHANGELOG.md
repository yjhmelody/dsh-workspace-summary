# Changelog

## 2.0.0

- Rewrite the plugin as a TypeScript project with tsdown, React TSX, and CSS Modules, and rename the package to `@local/dsh-workspace-context-digest`.
- Split the browser half into typed modules for extraction, Markdown, formatting, styles, the page, and the session card.
- Add Vitest coverage for event folding, path normalization, preview text, and Markdown output.
- Add typecheck, lint, test, and build scripts; keep `lib/` as generated output.
- Add a Chinese-primary README and keep the English version as `README.en.md`.
- Pin the development Node version to `24.15.0` in `.nvmrc`.
- Keep the shipped behavior: left-sidebar Context digest entry, local extraction, per-session cards, Markdown copy, carry-to-new-session, stop/progress, and workspace switching.

## 1.0.0

- Add the **Context digest** entry to the DSH Web client's left sidebar.
- Build one digest per workspace from the local Session event window: latest request, latest result, user/assistant counts, tool calls, and workspace-relative files.
- Copy the whole digest as Markdown or hand it to a new session draft.
- Read, re-read, retry, open, and stop per session; keep built digests while switching workspaces.
- Ship English and Simplified Chinese UI dictionaries plus the plugin inventory icon and detail preview.
