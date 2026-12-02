/**
 * Pure event folding plus the Session reads that feed it.
 *
 * The initial read folds the window already open for the Session; older pages
 * are loaded one at a time on demand and merged, so no page or file count is
 * silently capped.
 */
import type {
  SessionEventLikeEntry, SessionReference,
} from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { Digest } from './types.js'

interface ContentBlockLike {
  type?: string
  text?: string
}

interface DigestEventData {
  content?: readonly ContentBlockLike[]
  message?: {
    content?: readonly ContentBlockLike[]
    isError?: boolean
  }
  source?: { kind?: string }
  name?: string
  arguments?: string
}

/** The part of a Session event this plugin reads. */
export interface DigestEvent {
  type: string
  time?: number
  data?: DigestEventData
}

/** The minimal Client Session service this read depends on. */
export interface SessionDigestContext {
  sessions: {
    using<T>(
      target: SessionId,
      options: { source: 'controllerOperation'; signal?: AbortSignal },
      operation: (reference: SessionReference) => T | Promise<T>,
    ): Promise<T>
  }
}

/** Concatenate the text blocks of a model message. */
export function textOf(content: readonly ContentBlockLike[] | undefined): string {
  if (content === undefined) return ''
  let out = ''
  for (const block of content) {
    if (block.type === 'text' && typeof block.text === 'string' && block.text.length > 0) {
      out += (out.length > 0 ? '\n' : '') + block.text
    }
  }
  return out.trim()
}

/** Trim and bound one display string. */
export function clip(text: string, max: number): string {
  const value = text.replace(/[ \t]+\n/g, '\n').trim()
  if (value.length <= max) return value
  return value.slice(0, max - 1) + '…'
}

/**
 * A readable preview of model Markdown: drop heading markers, fences,
 * emphasis, link targets, and table separators so the card reads as prose.
 * The stored digest keeps the raw text for the Markdown copy.
 */
export function previewText(text: string): string {
  return text
    .replace(/```[^\n]*\n?/g, '')
    .replace(/```/g, '')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*\|?[\s:|-]{3,}\|?\s*$/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\[([^\]\n]+)\]\([^)\n]*\)/g, '$1')
    .replace(/^\s*\|(.+)\|\s*$/gm, (_line, inner: string) =>
      inner.split('|').map(cell => cell.trim()).filter(Boolean).join(' · '),
    )
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

/** The argument fields that name a file path in common tool calls. */
const FILE_KEYS = new Set(['file_path', 'filePath', 'path', 'target_file', 'notebook_path', 'filename', 'file'])

/**
 * Keep one workspace file path. Absolute paths outside the Session's
 * working directory are reads of shared tooling, not workspace context.
 */
export function normalizePath(raw: string, cwd: string | undefined): string | null {
  let value = raw.trim()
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

/** Collect every file-shaped argument value from one tool call. */
function collectFiles(rawArguments: string | undefined, cwd: string | undefined, target: string[]): void {
  if (rawArguments === undefined || rawArguments.length === 0 || rawArguments.length > 200_000) return
  let parsed: unknown
  try {
    parsed = JSON.parse(rawArguments)
  } catch {
    return
  }
  const visit = (value: unknown, depth: number): void => {
    if (depth > 5 || !isRecord(value)) return
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1)
      return
    }
    for (const key of Object.keys(value)) {
      const child = value[key]
      if (typeof child === 'string' && FILE_KEYS.has(key)) {
        const path = normalizePath(child, cwd)
        if (path !== null && !target.includes(path)) target.push(path)
      } else if (isRecord(child)) {
        visit(child, depth + 1)
      }
    }
  }
  visit(parsed, 0)
}

/** Fold Session events into the digest fields. */
export function foldEvents(events: readonly DigestEvent[], cwd: string | undefined, hasOlder: boolean): Digest {
  const digest: Digest = {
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
    hasOlder,
  }
  for (const event of events) {
    const data = event.data
    if (typeof event.time === 'number' && event.time > 0) {
      if (digest.firstAt === 0 || event.time < digest.firstAt) digest.firstAt = event.time
      if (event.time > digest.lastAt) digest.lastAt = event.time
    }
    if (event.type === 'user/message') {
      const text = textOf(data?.content)
      if (text.length === 0) continue
      digest.userCount += 1
      const source = data?.source
      if (source === undefined || source.kind === 'user') {
        digest.humanCount += 1
        digest.latestRequest = clip(text, 700)
        digest.requestAt = event.time ?? 0
      }
    } else if (event.type === 'assistant/message') {
      digest.assistantCount += 1
      const text = textOf(data?.message?.content)
      if (text.length > 0) {
        digest.latestResult = clip(text, 1400)
        digest.resultAt = event.time ?? 0
      }
    } else if (event.type === 'tool/call') {
      digest.toolCount += 1
      const name = typeof data?.name === 'string' && data.name.length > 0 ? data.name : 'tool'
      digest.toolNames[name] = (digest.toolNames[name] ?? 0) + 1
      collectFiles(data?.arguments, cwd, digest.files)
    } else if (event.type === 'tool/result') {
      if (data?.message?.isError === true) digest.errorCount += 1
    } else if (event.type === 'turn/start') {
      digest.turns += 1
    }
  }
  return digest
}

/** Merge a fold of an older page into the digest already built from the tail. */
export function mergeOlderDigest(base: Digest, older: Digest): Digest {
  const toolNames = { ...base.toolNames }
  for (const [name, count] of Object.entries(older.toolNames)) {
    toolNames[name] = (toolNames[name] ?? 0) + count
  }
  const files = [...base.files]
  for (const file of older.files) {
    if (!files.includes(file)) files.push(file)
  }
  const firstAt = base.firstAt === 0
    ? older.firstAt
    : older.firstAt === 0 ? base.firstAt : Math.min(base.firstAt, older.firstAt)
  return {
    ...base,
    turns: base.turns + older.turns,
    userCount: base.userCount + older.userCount,
    humanCount: base.humanCount + older.humanCount,
    assistantCount: base.assistantCount + older.assistantCount,
    toolCount: base.toolCount + older.toolCount,
    errorCount: base.errorCount + older.errorCount,
    toolNames,
    files,
    latestRequest: base.latestRequest.length > 0 ? base.latestRequest : older.latestRequest,
    latestResult: base.latestResult.length > 0 ? base.latestResult : older.latestResult,
    requestAt: base.requestAt !== 0 ? base.requestAt : older.requestAt,
    resultAt: base.resultAt !== 0 ? base.resultAt : older.resultAt,
    firstAt,
    lastAt: Math.max(base.lastAt, older.lastAt),
    eventCount: base.eventCount + older.eventCount,
    hasOlder: older.hasOlder,
  }
}

/** Ordered tool labels for one digest, most used first. */
export function topTools(digest: Digest): string[] {
  return Object.keys(digest.toolNames)
    .map(name => [name, digest.toolNames[name] ?? 0] as const)
    .sort((left, right) => right[1] - left[1])
    .slice(0, 4)
    .map(([name, count]) => `${name} ×${count}`)
}

function durableEvents(entries: readonly SessionEventLikeEntry[]): DigestEvent[] {
  const events: DigestEvent[] = []
  for (const entry of entries) {
    if (entry.type !== 'event') continue
    events.push({
      type: entry.event.type,
      time: entry.event.time,
      data: entry.event.data as unknown as DigestEventData,
    })
  }
  return events
}

/** Smallest durable sequence currently in the window, or undefined when empty. */
function minimumSeq(entries: readonly SessionEventLikeEntry[]): number | undefined {
  let min = Number.POSITIVE_INFINITY
  for (const entry of entries) min = Math.min(min, entry.event.seq)
  return Number.isFinite(min) ? min : undefined
}

/**
 * Read one Session into a digest.
 *
 * `older` false folds the window already open for the Session (the newest
 * page). `older` true loads exactly one earlier page and folds only the newly
 * loaded entries, ready to merge with `mergeOlderDigest`.
 */
export async function readSessionDigest(
  ctx: SessionDigestContext,
  sessionId: SessionId,
  cwd: string | undefined,
  signal?: AbortSignal,
  older = false,
): Promise<Digest> {
  const options: { source: 'controllerOperation'; signal?: AbortSignal } = { source: 'controllerOperation' }
  if (signal !== undefined) options.signal = signal
  return ctx.sessions.using(sessionId, options, async (reference) => {
    const isAborted = (): boolean => signal?.aborted === true
    if (isAborted()) throw new Error('aborted')
    const session = reference.binding.session
    const eventSource = reference.binding.eventSource
    const before = eventSource.getSnapshot()
    if (!older) {
      return foldEvents(durableEvents(before.entries), cwd, before.hasMore)
    }
    if (!before.hasMore) return foldEvents([], cwd, false)
    const cutoff = minimumSeq(before.entries)
    await session.loadOlder()
    if (isAborted()) throw new Error('aborted')
    const after = eventSource.getSnapshot()
    const olderEntries = cutoff === undefined
      ? after.entries
      : after.entries.filter(entry => entry.event.seq < cutoff)
    return foldEvents(durableEvents(olderEntries), cwd, after.hasMore)
  })
}

/**
 * Read a Session's complete loaded history by paging backwards in one retained
 * Session, reporting each merged page so the card can show progress.
 *
 * Starts from the Session's current window, so pages already loaded by the
 * conversation are included without being counted twice.
 */
export async function readAllSessionDigest(
  ctx: SessionDigestContext,
  sessionId: SessionId,
  cwd: string | undefined,
  signal?: AbortSignal,
  onPage?: (digest: Digest) => void,
): Promise<Digest> {
  const options: { source: 'controllerOperation'; signal?: AbortSignal } = { source: 'controllerOperation' }
  if (signal !== undefined) options.signal = signal
  return ctx.sessions.using(sessionId, options, async (reference) => {
    const isAborted = (): boolean => signal?.aborted === true
    if (isAborted()) throw new Error('aborted')
    const session = reference.binding.session
    const eventSource = reference.binding.eventSource
    const initial = eventSource.getSnapshot()
    let digest = foldEvents(durableEvents(initial.entries), cwd, initial.hasMore)
    onPage?.(digest)
    while (digest.hasOlder) {
      if (isAborted()) throw new Error('aborted')
      const before = eventSource.getSnapshot()
      if (!before.hasMore) {
        digest = { ...digest, hasOlder: false }
        onPage?.(digest)
        break
      }
      const cutoff = minimumSeq(before.entries)
      await session.loadOlder()
      if (isAborted()) throw new Error('aborted')
      const after = eventSource.getSnapshot()
      const olderEntries = cutoff === undefined
        ? after.entries
        : after.entries.filter(entry => entry.event.seq < cutoff)
      const older = foldEvents(durableEvents(olderEntries), cwd, after.hasMore)
      digest = mergeOlderDigest(digest, older)
      onPage?.(digest)
      if (!after.hasMore) break
      if (older.eventCount === 0) break
    }
    return digest
  })
}
