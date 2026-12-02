/**
 * Workspace context digest — a left-sidebar panel for the DSH Web client.
 *
 * It lists the sessions of one workspace and condenses each session's recent
 * conversation log into a small, reviewable digest: the latest human request,
 * the latest assistant result, message/tool counts, and the files the tools
 * touched. Everything is extracted locally from the Session event window; no
 * model request is made.
 *
 * The same operation backs three surfaces: the page cards, the Markdown copy,
 * and the prompt handed to a new session draft.
 */

window.__ModuleLoader__.load({
  id: '@local/workspace-context-digest',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState } = React

    const NS = 'workspaceContextDigest'
    const PANEL_ID = 'workspace-context-digest'
    /** Event pages pulled per Session; a page is a bounded tail-before slice. */
    const MAX_PAGES = 8
    /** Sessions a fresh build reads, and how many each "read more" adds. */
    const BATCH = 12
    const EMPTY_LIST = Object.freeze([])
    const EMPTY_OBJECT = Object.freeze({})
    const EMPTY_MAP = new Map()

    const en = {
      panel: 'Context digest',
      title: 'Workspace context digest',
      intro: 'Read the sessions in a workspace and condense each conversation into one reviewable page. Extraction runs locally from session logs; no model request is sent.',
      workspace: 'Workspace',
      loading: 'Loading workspaces…',
      noWorkspaces: 'No workspaces yet. Add one from the left sidebar first.',
      noSessions: 'This workspace has no sessions yet.',
      newSession: 'New session',
      generate: 'Build digest',
      rebuild: 'Rebuild',
      stop: 'Stop',
      reading: 'Reading {done} / {total}',
      readingOne: 'Reading…',
      notBuilt: 'Not built yet.',
      readOne: 'Read session',
      retry: 'Retry',
      sessions: 'Sessions',
      running: 'Running',
      waiting: 'Waiting for you',
      tools: 'Tool calls',
      files: 'Files',
      lastActivity: 'Last activity',
      localNote: 'Extracted locally from {done} of {total} sessions; no model request.',
      hiddenArchived: 'Archived sessions hidden: {n}',
      loadMore: 'Read {n} more',
      partial: 'Only the most recent events were read.',
      latestRequest: 'Latest request',
      latestResult: 'Latest result',
      messageCount: '{user} user · {assistant} assistant',
      updated: 'Updated {time}',
      open: 'Open session',
      openNew: 'Open in new session',
      copy: 'Copy Markdown',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      needDigest: 'Build the digest first.',
      stopped: 'Stopped after {done} of {total} sessions.',
      prebuildHint: '{n} sessions are not read yet. Build the digest to read them in order, or read one session from its card.',
      failed: 'Could not read this session: {message}',
      emptyDigest: 'No readable messages in the loaded events.',
      newActivity: 'New activity',
      carryPrompt: 'Here is a locally extracted digest of every session in this workspace. Fill the gaps and inconsistencies, then rewrite it as one clear summary of what the workspace is about and where work stands.\n\n{digest}',
      markdownTitle: 'Workspace context digest: {workspace}',
      markdownPath: 'Directory',
      markdownTime: 'Generated',
      markdownSessions: 'Sessions',
    }

    const zh = {
      panel: '上下文总结',
      title: '工作区上下文总结',
      intro: '读取一个工作区里的会话，把每个会话的上下文压缩成一页可复查的摘要。内容在浏览器内从会话日志本地提取，不会发送模型请求。',
      workspace: '工作区',
      loading: '正在加载工作区…',
      noWorkspaces: '还没有工作区，请先在左侧栏添加一个工作区。',
      noSessions: '这个工作区还没有会话。',
      newSession: '新建会话',
      generate: '生成总结',
      rebuild: '重新生成',
      stop: '停止',
      reading: '正在读取 {done} / {total}',
      readingOne: '正在读取…',
      notBuilt: '尚未生成。',
      readOne: '读取这个会话',
      retry: '重试',
      sessions: '会话',
      running: '运行中',
      waiting: '等待你回复',
      tools: '工具调用',
      files: '涉及文件',
      lastActivity: '最近活动',
      localNote: '本地提取自 {done}/{total} 个会话，不调用模型。',
      hiddenArchived: '已隐藏归档会话：{n} 个',
      loadMore: '再读取 {n} 个',
      partial: '只读取了最近的一部分事件。',
      latestRequest: '最近需求',
      latestResult: '最近进展',
      messageCount: '{user} 条用户 · {assistant} 条助手',
      updated: '更新于 {time}',
      open: '打开会话',
      openNew: '带到新会话',
      copy: '复制 Markdown',
      copied: '已复制',
      copyFailed: '复制失败',
      needDigest: '请先生成总结。',
      stopped: '已停止：读取了 {done}/{total} 个会话。',
      prebuildHint: '还有 {n} 个会话未读取。生成总结会按顺序读取它们，也可以在卡片上单独读取一个会话。',
      failed: '读取这个会话失败：{message}',
      emptyDigest: '读到的内容里没有可展示的消息。',
      newActivity: '有新活动',
      carryPrompt: '下面是从这个工作区所有会话里本地提取的上下文摘要。请补全缺口、纠正不一致，然后把它重写成一份清晰的总结，说明这个工作区在做什么、目前进展到哪里。\n\n{digest}',
      markdownTitle: '工作区上下文总结：{workspace}',
      markdownPath: '目录',
      markdownTime: '生成时间',
      markdownSessions: '会话数',
    }

    const dateTimeFormats = new Map()

    /** A locale-specific formatter, cached across renders. */
    function timeFormatter(locale) {
      const key = typeof locale === 'string' && locale.length > 0 ? locale : ''
      let formatter = dateTimeFormats.get(key)
      if (formatter === undefined) {
        formatter = new Intl.DateTimeFormat(key || undefined, {
          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        })
        dateTimeFormats.set(key, formatter)
      }
      return formatter
    }

    /** Format one epoch-millisecond timestamp for the page and Markdown. */
    function formatTime(value, locale) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return ''
      return timeFormatter(locale).format(new Date(value))
    }

    /** The readable error text of a thrown value. */
    function messageOf(error) {
      if (error && typeof error.message === 'string' && error.message.length > 0) return error.message
      return String(error)
    }

    /** Concatenate the text blocks of a model message. */
    function textOf(content) {
      if (!Array.isArray(content)) return ''
      let out = ''
      for (const block of content) {
        if (block && block.type === 'text' && typeof block.text === 'string' && block.text.length > 0) {
          out += (out.length > 0 ? '\n' : '') + block.text
        }
      }
      return out.trim()
    }

    /** Trim and bound one display string. */
    function clip(text, max) {
      const value = String(text).replace(/[ \t]+\n/g, '\n').trim()
      if (value.length <= max) return value
      return value.slice(0, max - 1) + '…'
    }

    /**
     * A readable preview of model Markdown: drop heading markers, fences,
     * emphasis, link targets, and table separators so the card reads as prose.
     * The stored digest keeps the raw text for the Markdown copy.
     */
    function previewText(text) {
      return String(text)
        .replace(/```[^\n]*\n?/g, '')
        .replace(/```/g, '')
        .replace(/^\s*#{1,6}\s+/gm, '')
        .replace(/^\s*>\s?/gm, '')
        .replace(/^\s*\|?[\s:|-]{3,}\|?\s*$/gm, '')
        .replace(/\*\*([^*\n]+)\*\*/g, '$1')
        .replace(/__([^_\n]+)__/g, '$1')
        .replace(/`([^`\n]+)`/g, '$1')
        .replace(/\[([^\]\n]+)\]\([^)\n]*\)/g, '$1')
        .replace(/^\s*\|(.+)\|\s*$/gm, (line, inner) => inner.split('|').map(cell => cell.trim()).filter(Boolean).join(' · '))
        .replace(/[ \t]{2,}/g, ' ')
        .trim()
    }

    /** The argument fields that name a file path in common tool calls. */
    const FILE_KEYS = new Set(['file_path', 'filePath', 'path', 'target_file', 'notebook_path', 'filename', 'file'])

    /**
     * Keep one workspace file path. Absolute paths outside the Session's
     * working directory are reads of shared tooling, not workspace context.
     */
    function normalizePath(raw, cwd) {
      let value = String(raw).trim()
      if (value.length === 0 || value.length > 300) return null
      if (/[\n\r\t]/.test(value)) return null
      if (/^https?:\/\//i.test(value)) return null
      if (value.includes('app.asar')) return null
      if (!value.includes('/') && !/\.[a-z0-9]{1,8}$/i.test(value)) return null
      const hasCwd = typeof cwd === 'string' && cwd.length > 0
      if (hasCwd && value.startsWith(cwd + '/')) {
        value = value.slice(cwd.length + 1)
      } else if (hasCwd && value.startsWith('/')) {
        return null
      }
      if (value.length === 0 || value === '.' || value === '..') return null
      return value
    }

    /** Collect file-shaped argument values from one tool call. */
    function collectFiles(rawArguments, cwd, target) {
      if (typeof rawArguments !== 'string' || rawArguments.length === 0 || rawArguments.length > 200000) return
      let parsed
      try { parsed = JSON.parse(rawArguments) } catch { return }
      const visit = (value, depth) => {
        if (depth > 5 || value === null || typeof value !== 'object' || target.length >= 8) return
        if (Array.isArray(value)) {
          for (const item of value) visit(item, depth + 1)
          return
        }
        for (const key of Object.keys(value)) {
          const child = value[key]
          if (typeof child === 'string' && FILE_KEYS.has(key)) {
            const path = normalizePath(child, cwd)
            if (path !== null && !target.includes(path)) target.push(path)
          } else if (child !== null && typeof child === 'object') {
            visit(child, depth + 1)
          }
        }
      }
      visit(parsed, 0)
    }

    /** Fold the Session events into the digest fields. */
    function foldEvents(events, cwd, truncated) {
      const digest = {
        turns: 0,
        userCount: 0,
        humanCount: 0,
        assistantCount: 0,
        toolCount: 0,
        errorCount: 0,
        toolNames: {},
        files: [],
        latestRequest: '',
        latestResult: '',
        requestAt: 0,
        resultAt: 0,
        firstAt: 0,
        lastAt: 0,
        eventCount: events.length,
        truncated: truncated === true,
      }
      for (const event of events) {
        if (!event || typeof event !== 'object') continue
        const data = event.data
        if (typeof event.time === 'number' && event.time > 0) {
          if (digest.firstAt === 0 || event.time < digest.firstAt) digest.firstAt = event.time
          if (event.time > digest.lastAt) digest.lastAt = event.time
        }
        if (event.type === 'user/message') {
          const text = textOf(data && data.content)
          if (text.length === 0) continue
          digest.userCount += 1
          const source = data && data.source
          if (!source || source.kind === 'user') {
            digest.humanCount += 1
            digest.latestRequest = clip(text, 700)
            digest.requestAt = event.time
          }
        } else if (event.type === 'assistant/message') {
          digest.assistantCount += 1
          const text = textOf(data && data.message && data.message.content)
          if (text.length > 0) {
            digest.latestResult = clip(text, 1400)
            digest.resultAt = event.time
          }
        } else if (event.type === 'tool/call') {
          digest.toolCount += 1
          const name = data && typeof data.name === 'string' && data.name.length > 0 ? data.name : 'tool'
          digest.toolNames[name] = (digest.toolNames[name] || 0) + 1
          collectFiles(data && data.arguments, cwd, digest.files)
        } else if (event.type === 'tool/result') {
          if (data && data.message && data.message.isError === true) digest.errorCount += 1
        } else if (event.type === 'turn/start') {
          digest.turns += 1
        }
      }
      return digest
    }

    /**
     * Read one Session's recent context into a digest.
     * Retains the Session only for the read and releases it when done.
     */
    async function readSessionDigest(ctx, sessionId, cwd, signal) {
      return ctx.sessions.using(sessionId, { source: 'controllerOperation', signal }, async (reference) => {
        if (signal && signal.aborted) throw new Error('aborted')
        const session = reference.binding.session
        const eventSource = reference.binding.eventSource
        let current = eventSource.getSnapshot()
        let pages = 0
        while (current && current.hasMore === true && pages < MAX_PAGES) {
          if (signal && signal.aborted) throw new Error('aborted')
          const revision = current.revision
          try {
            await session.loadOlder()
          } catch {
            // A partial window is still useful; stop paging and report it.
            current = eventSource.getSnapshot() || current
            break
          }
          const next = eventSource.getSnapshot()
          if (!next || next.revision === revision) break
          current = next
          pages += 1
        }
        const entries = current && Array.isArray(current.entries) ? current.entries : []
        const events = []
        for (const entry of entries) {
          if (entry && entry.type === 'event' && entry.event) events.push(entry.event)
        }
        return foldEvents(events, cwd, Boolean(current && current.hasMore))
      })
    }

    /** Best-effort clipboard write with a selection fallback for non-secure contexts. */
    async function copyToClipboard(text) {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text)
          return true
        }
      } catch {
        // Fall through to the selection fallback.
      }
      try {
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.top = '0'
        area.style.left = '-9999px'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = document.execCommand('copy')
        area.remove()
        return ok
      } catch {
        return false
      }
    }

    /** Ordered tool labels for one digest, most used first. */
    function topTools(digest) {
      const names = digest && digest.toolNames ? digest.toolNames : {}
      return Object.keys(names)
        .map(name => [name, names[name]])
        .sort((left, right) => right[1] - left[1])
        .slice(0, 4)
        .map(([name, count]) => name + ' ×' + count)
    }

    /** Which of one workspace's sessions the digest covers. */
    function digestMarkdown(workspace, members, digests, t, locale) {
      const lines = []
      lines.push('# ' + t('markdownTitle', { workspace: workspace.title }))
      lines.push('')
      lines.push('- ' + t('markdownPath') + ': `' + workspace.path + '`')
      lines.push('- ' + t('markdownTime') + ': ' + formatTime(Date.now(), locale))
      lines.push('- ' + t('markdownSessions') + ': ' + members.length)
      const readCount = members.filter(summary => digests[summary.id] && digests[summary.id].status === 'ok').length
      lines.push('- ' + t('localNote', { done: readCount, total: members.length }))
      lines.push('')
      members.forEach((summary, index) => {
        const entry = digests[summary.id]
        lines.push('## ' + (index + 1) + '. ' + summary.displayTitle)
        lines.push('')
        if (!entry || entry.status !== 'ok') {
          lines.push('- ' + t('notBuilt'))
          lines.push('')
          return
        }
        const digest = entry.digest
        const oneLine = text => String(text).replace(/\s+/g, ' ').trim()
        lines.push('- ' + t('updated', { time: formatTime(summary.updatedAt, locale) }))
        if (digest.latestRequest) lines.push('- ' + t('latestRequest') + ': ' + oneLine(digest.latestRequest))
        if (digest.latestResult) lines.push('- ' + t('latestResult') + ': ' + oneLine(digest.latestResult))
        lines.push('- ' + t('messageCount', { user: digest.humanCount, assistant: digest.assistantCount }))
        if (digest.toolCount > 0) lines.push('- ' + t('tools') + ': ' + topTools(digest).join(', '))
        if (digest.files.length > 0) lines.push('- ' + t('files') + ': ' + digest.files.map(file => '`' + file + '`').join(', '))
        if (digest.truncated) lines.push('- ' + t('partial'))
        lines.push('')
      })
      return lines.join('\n')
    }

    const CSS = `
.wcd-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
}
.wcd-head {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  box-sizing: border-box;
  padding: 28px clamp(20px, 4vw, 48px) 18px;
}
.wcd-heading { min-width: 0; max-width: 100%; }
.wcd-title { margin: 0; font-size: 20px; line-height: 28px; font-weight: 500; }
.wcd-intro {
  margin: 4px 0 0;
  max-width: 64ch;
  font-size: 13px;
  line-height: 20px;
  color: var(--dsw-alias-label-secondary);
}
.wcd-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.wcd-selectWrap { position: relative; display: inline-flex; align-items: center; max-width: 260px; }
.wcd-select {
  appearance: none;
  height: 30px;
  max-width: 260px;
  padding: 0 28px 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 18px;
  cursor: pointer;
  text-overflow: ellipsis;
  color-scheme: light dark;
}
.wcd-select:disabled { opacity: 0.5; cursor: default; }
.wcd-selectWrap::after {
  content: '';
  position: absolute;
  right: 11px;
  width: 5px;
  height: 5px;
  border-right: 1.5px solid var(--dsw-alias-label-secondary);
  border-bottom: 1.5px solid var(--dsw-alias-label-secondary);
  transform: translateY(-2px) rotate(45deg);
  pointer-events: none;
}
.wcd-button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
}
.wcd-button:disabled { opacity: 0.5; cursor: default; }
.wcd-primary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
}
.wcd-button:focus-visible,
.wcd-link:focus-visible,
.wcd-select:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
@media (hover: hover) {
  .wcd-button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
  .wcd-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
  .wcd-link:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
}
.wcd-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.wcd-column {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 960px;
  margin: 0 auto;
  box-sizing: border-box;
  padding: 0 clamp(20px, 4vw, 48px) 48px;
}
.wcd-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.wcd-stat {
  min-width: 0;
  padding: 12px 14px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
}
.wcd-statValue { font-size: 20px; line-height: 28px; font-weight: 500; font-variant-numeric: tabular-nums; }
.wcd-statLabel { margin-top: 2px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.wcd-overviewText {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.wcd-progress { display: flex; align-items: center; gap: 10px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.wcd-bar {
  position: relative;
  flex: 1;
  max-width: 240px;
  height: 4px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  overflow: hidden;
}
.wcd-barFill { height: 100%; background: var(--dsw-alias-state-business-primary); transition: width 160ms ease; }
.wcd-list { display: flex; flex-direction: column; gap: 10px; }
.wcd-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
}
.wcd-cardHead { display: flex; align-items: center; gap: 8px; min-width: 0; }
.wcd-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--dsw-alias-state-idle-primary);
}
.wcd-dot[data-tone='run'] {
  background: var(--dsw-alias-state-business-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-business-primary) 18%, transparent);
}
.wcd-dot[data-tone='wait'] { background: var(--dsw-alias-state-warn-primary); }
.wcd-cardTitle {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 14px;
  line-height: 20px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wcd-time { flex: none; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.wcd-badge {
  flex: none;
  padding: 0 6px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 18px;
}
.wcd-badge[data-tone='live'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, transparent);
  color: var(--dsw-alias-state-business-primary);
}
.wcd-badge[data-tone='wait'] {
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 45%, transparent);
  color: var(--dsw-alias-state-warn-primary);
}
.wcd-field { display: flex; flex-direction: column; gap: 2px; }
.wcd-fieldLabel { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); }
.wcd-text {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 20px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}
.wcd-meta { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.wcd-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.wcd-chip {
  max-width: 100%;
  padding: 0 7px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 18px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wcd-cardFoot { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
.wcd-link {
  appearance: none;
  /* 3px of padding gives the 18px label a 24px hit target without moving its text. */
  margin: -3px 0;
  padding: 3px 0;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}
.wcd-link:disabled { opacity: 0.5; cursor: default; }
.wcd-muted { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.wcd-hint { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.wcd-notice {
  margin: 0;
  padding: 8px 12px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.wcd-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
.wcd-error { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-error-primary); }
.wcd-empty {
  padding: 30px 20px;
  border: 0.5px dashed var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
  text-align: center;
}
.wcd-emptyActions { display: flex; justify-content: center; gap: 8px; margin-top: 12px; }
.wcd-glyph { display: block; }
@media (max-width: 719px) {
  .wcd-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wcd-toolbar { justify-content: flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .wcd-barFill { transition: none; }
}
`

    /** One labeled digest paragraph. */
    function Field({ label, text }) {
      return h('div', { className: 'wcd-field' },
        h('span', { className: 'wcd-fieldLabel' }, label),
        h('p', { className: 'wcd-text', title: text }, text))
    }

    /** The sidebar glyph: a condensed document and a spark. */
    function PanelGlyph({ size }) {
      const edge = typeof size === 'number' && size > 0 ? size : 16
      return h('svg', {
        className: 'wcd-glyph',
        width: edge,
        height: edge,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': 'true',
        focusable: 'false',
      },
        h('rect', {
          x: 3.25, y: 4.25, width: 13.5, height: 15.5, rx: 3.2,
          stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M6.6 9.1h6.9M6.6 12.5h4.9M6.6 15.9h6.3',
          stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round',
        }),
        h('path', {
          d: 'M18.7 3.1l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z',
          fill: 'currentColor',
        }))
    }

    /** One session card: identity, status, digest body, and actions. */
    function SessionCard({ summary, entry, status, t, locale, busy, onOpen, onRead }) {
      const running = status && typeof status.running === 'boolean' ? status.running : summary.running === true
      const waiting = Boolean(status && status.pendingInteraction)
      const tone = waiting ? 'wait' : running ? 'run' : 'idle'
      const child = []

      child.push(h('div', { className: 'wcd-cardHead', key: 'head' },
        h('span', { className: 'wcd-dot', 'data-tone': tone, 'aria-hidden': 'true' }),
        h('h2', { className: 'wcd-cardTitle', title: summary.displayTitle }, summary.displayTitle),
        h('span', { className: 'wcd-time' }, formatTime(summary.updatedAt, locale)),
        running ? h('span', { className: 'wcd-badge', 'data-tone': 'live', key: 'run' }, t('running')) : null,
        waiting ? h('span', { className: 'wcd-badge', 'data-tone': 'wait', key: 'wait' }, t('waiting')) : null,
        entry && entry.status === 'ok' && summary.updatedAt > entry.readAt
          ? h('span', { className: 'wcd-badge', key: 'new' }, t('newActivity'))
          : null))

      const body = []
      if (!entry) {
        // The card's own "read" action already states what to do before a build.
      } else if (entry.status === 'pending') {
        body.push(h('p', { className: 'wcd-muted', key: 'pending' }, t('readingOne')))
      } else if (entry.status === 'error') {
        body.push(h('p', { className: 'wcd-error', key: 'error' }, t('failed', { message: entry.message })))
      } else {
        const digest = entry.digest
        const request = digest.latestRequest ? (previewText(digest.latestRequest) || digest.latestRequest) : ''
        const result = digest.latestResult ? (previewText(digest.latestResult) || digest.latestResult) : ''
        if (request) body.push(h(Field, { key: 'request', label: t('latestRequest'), text: request }))
        if (result) body.push(h(Field, { key: 'result', label: t('latestResult'), text: result }))
        if (!request && !result) {
          body.push(h('p', { className: 'wcd-muted', key: 'none' }, t('emptyDigest')))
        }
        const meta = [t('messageCount', { user: digest.humanCount, assistant: digest.assistantCount })]
        if (digest.toolCount > 0) meta.push(t('tools') + ': ' + digest.toolCount)
        body.push(h('div', { className: 'wcd-meta', key: 'meta' }, meta.map((text, index) => h('span', { key: index }, text))))
        const tools = topTools(digest)
        if (tools.length > 0) {
          body.push(h('div', { className: 'wcd-chips', key: 'tools' }, tools.map(text => h('code', { className: 'wcd-chip', key: text }, text))))
        }
        if (digest.files.length > 0) {
          body.push(h('div', { className: 'wcd-chips', key: 'files' }, digest.files.map(file => h('code', {
            className: 'wcd-chip', key: file, title: file,
          }, file))))
        }
        if (digest.truncated) body.push(h('p', { className: 'wcd-muted', key: 'partial' }, t('partial')))
      }
      if (body.length > 0) child.push(h('div', { className: 'wcd-cardBody', key: 'body' }, body))

      const actionLabel = entry && entry.status === 'ok'
        ? t('rebuild')
        : entry && entry.status === 'error' ? t('retry') : t('readOne')
      child.push(h('div', { className: 'wcd-cardFoot', key: 'foot' },
        h('button', { type: 'button', className: 'wcd-link', onClick: () => onOpen(summary.id) }, t('open')),
        h('button', {
          type: 'button', className: 'wcd-link', disabled: busy === true, onClick: () => onRead(summary),
        }, actionLabel)))

      return h('article', { className: 'wcd-card' }, child)
    }

    /** The global panel page. */
    function DigestPage(props) {
      const { t, useWorkspaces, useSessions, useSessionStatus, readSession, openSession, startSession, newSession, getLocale } = props
      const locale = getLocale ? getLocale() : undefined
      const items = useWorkspaces(state => state.items) || EMPTY_LIST
      const archived = useWorkspaces(state => state.archivedSessionIds) || EMPTY_LIST
      const phase = useWorkspaces(state => state.phase)
      const byId = useSessions(state => state.byId) || EMPTY_OBJECT
      const statuses = useSessionStatus(state => state) || EMPTY_MAP

      const [picked, setPicked] = useState(undefined)
      const [digests, setDigests] = useState({})
      const [reading, setReading] = useState(null)
      const [limit, setLimit] = useState(BATCH)
      const [busyId, setBusyId] = useState(null)
      const [copyState, setCopyState] = useState('idle')
      const [notice, setNotice] = useState(null)
      const readingRef = useRef(false)
      const abortRef = useRef(null)
      const copyTimer = useRef(undefined)
      const noticeTimer = useRef(undefined)

      const autoId = useMemo(() => {
        let bestId = null
        let bestAt = -1
        for (const workspace of items) {
          for (const id of workspace.sessionIds) {
            const summary = byId[id]
            if (!summary || summary.blank) continue
            if (summary.updatedAt > bestAt) { bestAt = summary.updatedAt; bestId = workspace.workspaceId }
          }
        }
        if (bestId !== null) return bestId
        return items.length > 0 ? items[0].workspaceId : null
      }, [items, byId])

      const active = useMemo(() => {
        const wanted = picked === undefined ? autoId : picked
        return items.find(item => item.workspaceId === wanted) || items[0] || null
      }, [items, picked, autoId])
      const activeId = active ? active.workspaceId : null

      const members = useMemo(() => {
        if (!active) return EMPTY_LIST
        const out = []
        const seen = new Set()
        for (const id of active.sessionIds) {
          if (seen.has(id)) continue
          seen.add(id)
          const summary = byId[id]
          if (!summary || summary.blank || summary.origin === 'subagent') continue
          if (archived.indexOf(id) >= 0) continue
          out.push(summary)
        }
        out.sort((left, right) => (right.updatedAt || 0) - (left.updatedAt || 0))
        return out
      }, [active, byId, archived])

      const hiddenArchived = useMemo(() => {
        if (!active) return 0
        let count = 0
        for (const id of active.sessionIds) {
          if (archived.indexOf(id) < 0) continue
          const summary = byId[id]
          if (summary && !summary.blank && summary.origin !== 'subagent') count += 1
        }
        return count
      }, [active, byId, archived])

      const counts = useMemo(() => {
        const map = new Map()
        for (const workspace of items) {
          let count = 0
          const seen = new Set()
          for (const id of workspace.sessionIds) {
            if (seen.has(id)) continue
            seen.add(id)
            const summary = byId[id]
            if (!summary || summary.blank || summary.origin === 'subagent') continue
            if (archived.indexOf(id) >= 0) continue
            count += 1
          }
          map.set(workspace.workspaceId, count)
        }
        return map
      }, [items, byId, archived])

      useEffect(() => {
        if (abortRef.current) abortRef.current.abort()
        abortRef.current = null
        readingRef.current = false
        setLimit(BATCH)
        setBusyId(null)
        setCopyState('idle')
        setReading(null)
        setNotice(null)
      }, [activeId])

      useEffect(() => () => {
        if (abortRef.current) abortRef.current.abort()
        if (copyTimer.current !== undefined) window.clearTimeout(copyTimer.current)
        if (noticeTimer.current !== undefined) window.clearTimeout(noticeTimer.current)
      }, [])

      const hasDigest = useMemo(() => {
        for (const summary of members) {
          const entry = digests[summary.id]
          if (entry && entry.status === 'ok') return true
        }
        return false
      }, [members, digests])

      const readDone = useMemo(() => {
        let count = 0
        for (const summary of members) {
          const entry = digests[summary.id]
          if (entry && entry.status === 'ok') count += 1
        }
        return count
      }, [members, digests])

      const flash = (text) => {
        setNotice(text)
        if (noticeTimer.current !== undefined) window.clearTimeout(noticeTimer.current)
        noticeTimer.current = window.setTimeout(() => {
          noticeTimer.current = undefined
          setNotice(null)
        }, 3200)
      }

      const runTargets = async (targets) => {
        const controller = new AbortController()
        abortRef.current = controller
        readingRef.current = true
        setDigests(previous => {
          const next = Object.assign({}, previous)
          for (const summary of targets) next[summary.id] = { status: 'pending' }
          return next
        })
        setReading({ done: 0, total: targets.length })
        let done = 0
        let aborted = false
        for (const summary of targets) {
          if (controller.signal.aborted) { aborted = true; break }
          try {
            const digest = await readSession(summary.id, summary.cwd, controller.signal)
            if (controller.signal.aborted) { aborted = true; break }
            setDigests(previous => Object.assign({}, previous, {
              [summary.id]: { status: 'ok', digest, readAt: Date.now() },
            }))
          } catch (error) {
            if (controller.signal.aborted) { aborted = true; break }
            setDigests(previous => Object.assign({}, previous, {
              [summary.id]: { status: 'error', message: messageOf(error) },
            }))
          }
          done += 1
          setReading({ done, total: targets.length })
        }
        setDigests(previous => {
          let changed = false
          const next = Object.assign({}, previous)
          for (const key of Object.keys(next)) {
            if (next[key] && next[key].status === 'pending') { delete next[key]; changed = true }
          }
          return changed ? next : previous
        })
        readingRef.current = false
        abortRef.current = null
        setReading(null)
        if (aborted) flash(t('stopped', { done, total: targets.length }))
      }

      const generate = () => {
        if (readingRef.current || busyId !== null || !active) return
        const targets = members.slice(0, limit)
        if (targets.length === 0) return
        void runTargets(targets)
      }

      const stop = () => {
        if (abortRef.current) abortRef.current.abort()
      }

      const readOne = (summary) => {
        if (readingRef.current || busyId !== null) return
        setBusyId(summary.id)
        setDigests(previous => Object.assign({}, previous, { [summary.id]: { status: 'pending' } }))
        readSession(summary.id, summary.cwd, undefined)
          .then((digest) => {
            setDigests(previous => Object.assign({}, previous, {
              [summary.id]: { status: 'ok', digest, readAt: Date.now() },
            }))
          })
          .catch((error) => {
            setDigests(previous => Object.assign({}, previous, {
              [summary.id]: { status: 'error', message: messageOf(error) },
            }))
          })
          .finally(() => { setBusyId(null) })
      }

      const markdown = () => {
        if (!active) return ''
        return digestMarkdown(active, members, digests, t, locale)
      }

      const onCopy = async () => {
        const text = markdown()
        if (text.length === 0) return
        const ok = await copyToClipboard(text)
        if (copyTimer.current !== undefined) window.clearTimeout(copyTimer.current)
        setCopyState(ok ? 'ok' : 'fail')
        copyTimer.current = window.setTimeout(() => {
          copyTimer.current = undefined
          setCopyState('idle')
        }, 1800)
      }

      const onCarry = () => {
        if (!active || !hasDigest) return
        const text = digestMarkdown(active, members, digests, t, locale)
        try {
          startSession(active.workspaceId, { prompt: t('carryPrompt', { digest: text }), whenDraftExists: 'append' })
        } catch {
          // The shipped Workspace UI owns create failures and their notices.
        }
      }

      const lastActivity = members.reduce((latest, summary) => Math.max(latest, summary.updatedAt || 0), 0)
      const runningCount = members.reduce((count, summary) => {
        const status = statuses.get(summary.id)
        const running = status && typeof status.running === 'boolean' ? status.running : summary.running
        return count + (running === true ? 1 : 0)
      }, 0)
      let toolTotal = 0
      let fileTotal = 0
      const allFiles = new Set()
      for (const summary of members) {
        const entry = digests[summary.id]
        if (!entry || entry.status !== 'ok') continue
        toolTotal += entry.digest.toolCount
        for (const file of entry.digest.files) {
          if (!allFiles.has(file)) { allFiles.add(file); fileTotal += 1 }
        }
      }

      const head = h('div', { className: 'wcd-head', key: 'head' },
        h('div', { className: 'wcd-heading' },
          h('h1', { className: 'wcd-title' }, t('title')),
          h('p', { className: 'wcd-intro' }, t('intro'))),
        h('div', { className: 'wcd-toolbar', role: 'group', 'aria-label': t('title') },
          h('span', { className: 'wcd-selectWrap' },
            h('select', {
              className: 'wcd-select',
              'aria-label': t('workspace'),
              value: active ? active.workspaceId : '',
              disabled: items.length === 0 || reading !== null,
              onChange: (event) => { setPicked(event.target.value) },
            }, items.map(workspace => {
              const count = counts.get(workspace.workspaceId) || 0
              return h('option', { key: workspace.workspaceId, value: workspace.workspaceId },
                workspace.title + (count > 0 ? ' (' + count + ')' : ''))
            }))),
          h('button', {
            type: 'button', className: 'wcd-button wcd-primary',
            disabled: !active || members.length === 0 || reading !== null || busyId !== null,
            'aria-busy': reading !== null ? 'true' : undefined,
            onClick: generate,
          }, reading !== null
            ? t('reading', { done: reading.done, total: reading.total })
            : hasDigest ? t('rebuild') : t('generate')),
          reading !== null
            ? h('button', { type: 'button', className: 'wcd-button', onClick: stop }, t('stop'))
            : null,
          h('button', {
            type: 'button', className: 'wcd-button', disabled: !hasDigest, onClick: onCopy,
            title: hasDigest ? undefined : t('needDigest'),
          }, copyState === 'ok' ? t('copied') : copyState === 'fail' ? t('copyFailed') : t('copy')),
          h('button', {
            type: 'button', className: 'wcd-button', disabled: !hasDigest, onClick: onCarry,
            title: hasDigest ? undefined : t('needDigest'),
          }, t('openNew')),
          h('span', {
            className: 'wcd-sr', role: 'status', 'aria-live': 'polite', key: 'copy-status',
          }, copyState === 'ok' ? t('copied') : copyState === 'fail' ? t('copyFailed') : '')))

      const content = []
      if (items.length === 0) {
        content.push(h('div', { className: 'wcd-empty', key: 'empty' }, phase === 'pending' ? t('loading') : t('noWorkspaces')))
      } else if (active && members.length === 0) {
        content.push(h('div', { className: 'wcd-empty', key: 'none' },
          h('div', null, t('noSessions')),
          h('div', { className: 'wcd-emptyActions' },
            h('button', { type: 'button', className: 'wcd-button', onClick: () => { newSession(active.workspaceId) } }, t('newSession')))))
      } else if (active) {
        content.push(h('div', { className: 'wcd-stats', key: 'stats' },
          h('div', { className: 'wcd-stat' },
            h('div', { className: 'wcd-statValue' }, String(members.length)),
            h('div', { className: 'wcd-statLabel' }, t('sessions'))),
          h('div', { className: 'wcd-stat' },
            h('div', { className: 'wcd-statValue' }, String(runningCount)),
            h('div', { className: 'wcd-statLabel' }, t('running'))),
          h('div', { className: 'wcd-stat' },
            h('div', { className: 'wcd-statValue', title: hasDigest ? undefined : t('needDigest') }, hasDigest ? String(toolTotal) : '—'),
            h('div', { className: 'wcd-statLabel' }, t('tools'))),
          h('div', { className: 'wcd-stat' },
            h('div', { className: 'wcd-statValue', title: hasDigest ? undefined : t('needDigest') }, hasDigest ? String(fileTotal) : '—'),
            h('div', { className: 'wcd-statLabel' }, t('files')))))
        content.push(h('p', { className: 'wcd-overviewText', key: 'overview' },
          lastActivity > 0 ? h('span', null, t('lastActivity') + ' · ' + formatTime(lastActivity, locale)) : null,
          h('span', null, t('localNote', { done: readDone, total: members.length })),
          hiddenArchived > 0 ? h('span', null, t('hiddenArchived', { n: hiddenArchived })) : null))
        const hasAnyEntry = members.some(summary => Boolean(digests[summary.id]))
        if (!hasAnyEntry && reading === null) {
          content.push(h('p', { className: 'wcd-hint', key: 'hint' }, t('prebuildHint', { n: members.length })))
        }
        if (notice !== null) {
          content.push(h('p', { className: 'wcd-notice', key: 'notice', role: 'status', 'aria-live': 'polite' }, notice))
        }
        if (reading !== null) {
          const share = reading.total === 0 ? 0 : Math.round((reading.done / reading.total) * 100)
          content.push(h('div', { className: 'wcd-progress', key: 'progress' },
            h('span', { role: 'status', 'aria-live': 'polite' }, t('reading', { done: reading.done, total: reading.total })),
            h('span', {
              className: 'wcd-bar', role: 'progressbar',
              'aria-label': t('reading', { done: reading.done, total: reading.total }),
              'aria-valuemin': 0, 'aria-valuemax': reading.total, 'aria-valuenow': reading.done,
            }, h('span', { className: 'wcd-barFill', style: { width: share + '%' } }))))
        }
        const cards = members.slice(0, limit).map(summary => h(SessionCard, {
          key: summary.id,
          summary,
          entry: digests[summary.id],
          status: statuses.get(summary.id),
          t,
          locale,
          busy: busyId === summary.id || reading !== null,
          onOpen: openSession,
          onRead: readOne,
        }))
        content.push(h('div', { className: 'wcd-list', key: 'list' }, cards))
        if (limit < members.length) {
          const next = Math.min(BATCH, members.length - limit)
          content.push(h('button', {
            type: 'button', className: 'wcd-link', key: 'more',
            onClick: () => { setLimit(value => Math.min(members.length, value + BATCH)) },
          }, t('loadMore', { n: next })))
        }
      }

      return h('div', { className: 'wcd-page' },
        h('style', { dangerouslySetInnerHTML: { __html: CSS } }),
        head,
        h('div', { className: 'wcd-body' }, h('div', { className: 'wcd-column' }, content)))
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'workspace-context-digest: dictionaries')
        const t = ctx.locale.bind(NS)

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({
            readSession: (sessionId, cwd, signal) => readSessionDigest(ctx, sessionId, cwd, signal),
            openSession: (sessionId) => { ctx.uiWorkspace.openSession(sessionId) },
            startSession: (workspaceId, options) => { ctx.uiWorkspace.startSession(workspaceId, options) },
            newSession: (workspaceId) => { ctx.uiWorkspace.startSession(workspaceId) },
            getLocale: () => ctx.locale.getSnapshot().active,
          }),
        }, DigestPage))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 20,
          locale: NS,
          label: () => t('panel'),
        }, PanelGlyph))
      },
    }
  },
})
