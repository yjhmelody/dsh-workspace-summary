/** The workspace context digest page and its build/read state machine. */
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import type { SessionListState, SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceSnapshot, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session/client'
import type {
  InjectFace, PropsLocale, PropsRuntime, SnapshotSelectorHook,
} from '@deepseek-ai/dsh-client-ui-slots'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { copyToClipboard } from './clipboard.js'
import { formatTime, messageOf } from './format.js'
import { digestMarkdown } from './markdown.js'
import { NS, type Translate } from './locales.js'
import { SessionCard } from './SessionCard.js'
import styles from './digest.module.css'
import type { Digest, DigestMap, ReadingState } from './types.js'

const BATCH = 12

interface MainHooks {
  useWorkspaces: SnapshotSelectorHook<WorkspaceSnapshot>
  useSessions: SnapshotSelectorHook<SessionListState>
  useSessionStatus: SnapshotSelectorHook<SessionStatusSnapshot>
}

export interface DigestPageInjected {
  readSession: (sessionId: SessionId, cwd: string | undefined, signal?: AbortSignal) => Promise<Digest>
  openSession: (sessionId: SessionId) => void
  startSession: (
    workspaceId: WorkspaceView['workspaceId'],
    options: { prompt: string; whenDraftExists: 'append' },
  ) => void
  newSession: (workspaceId: WorkspaceView['workspaceId']) => void
  getLocale: () => string
}

type DigestPageProps = PropsRuntime<'main'>
  & MainHooks
  & PropsLocale<typeof NS>
  & InjectFace<DigestPageInjected>

type CopyState = 'idle' | 'ok' | 'fail'

export function DigestPage(props: DigestPageProps): ReactElement {
  const { t, readSession, openSession, startSession, newSession, getLocale } = props
  const useWorkspaces = props.useWorkspaces as SnapshotSelectorHook<WorkspaceSnapshot>
  const useSessions = props.useSessions as SnapshotSelectorHook<SessionListState>
  const useSessionStatus = props.useSessionStatus as SnapshotSelectorHook<SessionStatusSnapshot>
  const locale = getLocale()
  const items = useWorkspaces(state => state.items)
  const archived = useWorkspaces(state => state.archivedSessionIds)
  const phase = useWorkspaces(state => state.phase)
  const byId = useSessions(state => state.byId)
  const statuses = useSessionStatus(state => state)

  const [picked, setPicked] = useState<WorkspaceView['workspaceId'] | undefined>(undefined)
  const [digests, setDigests] = useState<DigestMap>({})
  const [reading, setReading] = useState<ReadingState | null>(null)
  const [limit, setLimit] = useState(BATCH)
  const [busyId, setBusyId] = useState<SessionId | null>(null)
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const [notice, setNotice] = useState<string | null>(null)
  const readingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const copyTimer = useRef<number | undefined>(undefined)
  const noticeTimer = useRef<number | undefined>(undefined)

  const autoId = useMemo<WorkspaceView['workspaceId'] | null>(() => {
    let bestId: WorkspaceView['workspaceId'] | null = null
    let bestAt = -1
    for (const workspace of items) {
      for (const id of workspace.sessionIds) {
        const summary = byId[id]
        if (summary === undefined || summary.blank) continue
        if (summary.updatedAt > bestAt) {
          bestAt = summary.updatedAt
          bestId = workspace.workspaceId
        }
      }
    }
    if (bestId !== null) return bestId
    return items.length > 0 ? (items[0]?.workspaceId ?? null) : null
  }, [items, byId])

  const active = useMemo<WorkspaceView | null>(() => {
    const wanted = picked ?? autoId
    return items.find(item => item.workspaceId === wanted) ?? items[0] ?? null
  }, [items, picked, autoId])
  const activeId = active?.workspaceId ?? null

  const members = useMemo<readonly SessionSummary[]>(() => {
    if (active === null) return []
    const out: SessionSummary[] = []
    const seen = new Set<SessionId>()
    for (const id of active.sessionIds) {
      if (seen.has(id)) continue
      seen.add(id)
      const summary = byId[id]
      if (summary === undefined || summary.blank || summary.origin === 'subagent') continue
      if (archived.includes(id)) continue
      out.push(summary)
    }
    out.sort((left, right) => (right.updatedAt || 0) - (left.updatedAt || 0))
    return out
  }, [active, byId, archived])

  const hiddenArchived = useMemo(() => {
    if (active === null) return 0
    let count = 0
    for (const id of active.sessionIds) {
      if (!archived.includes(id)) continue
      const summary = byId[id]
      if (summary !== undefined && !summary.blank && summary.origin !== 'subagent') count += 1
    }
    return count
  }, [active, byId, archived])

  const counts = useMemo(() => {
    const map = new Map<WorkspaceView['workspaceId'], number>()
    for (const workspace of items) {
      let count = 0
      const seen = new Set<SessionId>()
      for (const id of workspace.sessionIds) {
        if (seen.has(id)) continue
        seen.add(id)
        const summary = byId[id]
        if (summary === undefined || summary.blank || summary.origin === 'subagent') continue
        if (archived.includes(id)) continue
        count += 1
      }
      map.set(workspace.workspaceId, count)
    }
    return map
  }, [items, byId, archived])

  useEffect(() => {
    abortRef.current?.abort()
    abortRef.current = null
    readingRef.current = false
    setLimit(BATCH)
    setBusyId(null)
    setCopyState('idle')
    setReading(null)
    setNotice(null)
  }, [activeId])

  useEffect(() => () => {
    abortRef.current?.abort()
    if (copyTimer.current !== undefined) window.clearTimeout(copyTimer.current)
    if (noticeTimer.current !== undefined) window.clearTimeout(noticeTimer.current)
  }, [])

  const hasDigest = useMemo(
    () => members.some(summary => digests[summary.id]?.status === 'ok'),
    [members, digests],
  )
  const readDone = useMemo(
    () => members.filter(summary => digests[summary.id]?.status === 'ok').length,
    [members, digests],
  )
  const hasAnyEntry = useMemo(
    () => members.some(summary => digests[summary.id] !== undefined),
    [members, digests],
  )

  const flash = (text: string): void => {
    setNotice(text)
    if (noticeTimer.current !== undefined) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => {
      noticeTimer.current = undefined
      setNotice(null)
    }, 3200)
  }

  const runTargets = async (targets: readonly SessionSummary[]): Promise<void> => {
    const controller = new AbortController()
    abortRef.current = controller
    readingRef.current = true
    setDigests((previous) => {
      const next = { ...previous }
      for (const summary of targets) next[summary.id] = { status: 'pending' }
      return next
    })
    setReading({ done: 0, total: targets.length })
    let done = 0
    let aborted = false
    for (const summary of targets) {
      if (controller.signal.aborted) {
        aborted = true
        break
      }
      try {
        const digest = await readSession(summary.id, summary.cwd, controller.signal)
        if (controller.signal.aborted) {
          aborted = true
          break
        }
        setDigests(previous => ({
          ...previous,
          [summary.id]: { status: 'ok', digest, readAt: Date.now() },
        }))
      } catch (error) {
        if (controller.signal.aborted) {
          aborted = true
          break
        }
        setDigests(previous => ({
          ...previous,
          [summary.id]: { status: 'error', message: messageOf(error) },
        }))
      }
      done += 1
      setReading({ done, total: targets.length })
    }
    setDigests((previous) => {
      let changed = false
      const next = { ...previous }
      for (const key of Object.keys(next)) {
        if (next[key]?.status === 'pending') {
          delete next[key]
          changed = true
        }
      }
      return changed ? next : previous
    })
    readingRef.current = false
    abortRef.current = null
    setReading(null)
    if (aborted) flash(t('stopped', { done, total: targets.length }))
  }

  const generate = (): void => {
    if (readingRef.current || busyId !== null || active === null) return
    const targets = members.slice(0, limit)
    if (targets.length === 0) return
    void runTargets(targets)
  }

  const stop = (): void => {
    abortRef.current?.abort()
  }

  const readOne = (summary: SessionSummary): void => {
    if (readingRef.current || busyId !== null) return
    setBusyId(summary.id)
    setDigests(previous => ({ ...previous, [summary.id]: { status: 'pending' } }))
    readSession(summary.id, summary.cwd)
      .then((digest) => {
        setDigests(previous => ({
          ...previous,
          [summary.id]: { status: 'ok', digest, readAt: Date.now() },
        }))
      })
      .catch((error: unknown) => {
        setDigests(previous => ({
          ...previous,
          [summary.id]: { status: 'error', message: messageOf(error) },
        }))
      })
      .finally(() => { setBusyId(null) })
  }

  const markdown = (): string => {
    if (active === null) return ''
    return digestMarkdown(active, members, digests, t as Translate, locale)
  }

  const onCopy = async (): Promise<void> => {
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

  const onCarry = (): void => {
    if (active === null || !hasDigest) return
    const text = digestMarkdown(active, members, digests, t as Translate, locale)
    try {
      startSession(active.workspaceId, {
        prompt: t('carryPrompt', { digest: text }),
        whenDraftExists: 'append',
      })
    } catch {
      // The shipped Workspace UI owns create failures and their notices.
    }
  }

  const lastActivity = members.reduce((latest, summary) => Math.max(latest, summary.updatedAt || 0), 0)
  const runningCount = members.reduce((count, summary) => {
    const status = statuses.get(summary.id)
    const running = typeof status?.running === 'boolean' ? status.running : summary.running
    return count + (running === true ? 1 : 0)
  }, 0)
  let toolTotal = 0
  const allFiles = new Set<string>()
  for (const summary of members) {
    const entry = digests[summary.id]
    if (entry?.status !== 'ok') continue
    toolTotal += entry.digest.toolCount
    for (const file of entry.digest.files) allFiles.add(file)
  }

  const progressShare = reading === null || reading.total === 0
    ? 0
    : Math.round((reading.done / reading.total) * 100)
  const generateLabel = reading !== null
    ? t('reading', { done: reading.done, total: reading.total })
    : hasDigest ? t('rebuild') : t('generate')

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <div className={styles.heading}>
          <h1 className={styles.title}>{t('title')}</h1>
          <p className={styles.intro}>{t('intro')}</p>
        </div>
        <div className={styles.toolbar} role="group" aria-label={t('title')}>
          <span className={styles.selectWrap}>
            <select
              className={styles.select}
              aria-label={t('workspace')}
              value={active?.workspaceId ?? ''}
              disabled={items.length === 0 || reading !== null}
              onChange={(event) => { setPicked(event.target.value as WorkspaceView['workspaceId']) }}
            >
              {items.map((workspace) => {
                const count = counts.get(workspace.workspaceId) ?? 0
                return (
                  <option key={workspace.workspaceId} value={workspace.workspaceId}>
                    {workspace.title + (count > 0 ? ` (${count})` : '')}
                  </option>
                )
              })}
            </select>
          </span>
          <button
            type="button"
            className={`${styles.button} ${styles.primary}`}
            disabled={active === null || members.length === 0 || reading !== null || busyId !== null}
            aria-busy={reading !== null ? 'true' : undefined}
            onClick={generate}
          >
            {generateLabel}
          </button>
          {reading !== null && (
            <button type="button" className={styles.button} onClick={stop}>{t('stop')}</button>
          )}
          <button
            type="button"
            className={styles.button}
            disabled={!hasDigest}
            title={hasDigest ? undefined : t('needDigest')}
            onClick={() => { void onCopy() }}
          >
            {copyState === 'ok' ? t('copied') : copyState === 'fail' ? t('copyFailed') : t('copy')}
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={!hasDigest}
            title={hasDigest ? undefined : t('needDigest')}
            onClick={onCarry}
          >
            {t('openNew')}
          </button>
          <span className={styles.sr} role="status" aria-live="polite">
            {copyState === 'ok' ? t('copied') : copyState === 'fail' ? t('copyFailed') : ''}
          </span>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.column}>
          {items.length === 0 && (
            <div className={styles.empty}>{phase === 'pending' ? t('loading') : t('noWorkspaces')}</div>
          )}

          {items.length > 0 && active !== null && members.length === 0 && (
            <div className={styles.empty}>
              <div>{t('noSessions')}</div>
              <div className={styles.emptyActions}>
                <button type="button" className={styles.button} onClick={() => { newSession(active.workspaceId) }}>
                  {t('newSession')}
                </button>
              </div>
            </div>
          )}

          {items.length > 0 && active !== null && members.length > 0 && (
            <>
              <div className={styles.stats}>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{members.length}</div>
                  <div className={styles.statLabel}>{t('sessions')}</div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{runningCount}</div>
                  <div className={styles.statLabel}>{t('running')}</div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statValue} title={hasDigest ? undefined : t('needDigest')}>
                    {hasDigest ? toolTotal : '—'}
                  </div>
                  <div className={styles.statLabel}>{t('tools')}</div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statValue} title={hasDigest ? undefined : t('needDigest')}>
                    {hasDigest ? allFiles.size : '—'}
                  </div>
                  <div className={styles.statLabel}>{t('files')}</div>
                </div>
              </div>

              <p className={styles.overviewText}>
                {lastActivity > 0 && <span>{t('lastActivity')} · {formatTime(lastActivity, locale)}</span>}
                <span>{t('localNote', { done: readDone, total: members.length })}</span>
                {hiddenArchived > 0 && <span>{t('hiddenArchived', { n: hiddenArchived })}</span>}
              </p>

              {!hasAnyEntry && reading === null && (
                <p className={styles.hint}>{t('prebuildHint', { n: members.length })}</p>
              )}

              {notice !== null && (
                <p className={styles.notice} role="status" aria-live="polite">{notice}</p>
              )}

              {reading !== null && (
                <div className={styles.progress}>
                  <span role="status" aria-live="polite">
                    {t('reading', { done: reading.done, total: reading.total })}
                  </span>
                  <span
                    className={styles.bar}
                    role="progressbar"
                    aria-label={t('reading', { done: reading.done, total: reading.total })}
                    aria-valuemin={0}
                    aria-valuemax={reading.total}
                    aria-valuenow={reading.done}
                  >
                    <span className={styles.barFill} style={{ width: `${progressShare}%` }} />
                  </span>
                </div>
              )}

              <div className={styles.list}>
                {members.slice(0, limit).map((summary: SessionSummary) => (
                  <SessionCard
                    key={summary.id}
                    summary={summary}
                    entry={digests[summary.id]}
                    status={statuses.get(summary.id)}
                    locale={locale}
                    t={t as Translate}
                    busy={busyId === summary.id || reading !== null}
                    onOpen={openSession}
                    onRead={readOne}
                  />
                ))}
              </div>

              {limit < members.length && (
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => { setLimit(value => Math.min(members.length, value + BATCH)) }}
                >
                  {t('loadMore', { n: Math.min(BATCH, members.length - limit) })}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
