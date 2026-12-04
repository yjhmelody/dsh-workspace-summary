/** The workspace summary page and its build/read state machine. */
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import type { SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {
  InjectFace, PropsLocale, PropsRuntime,
} from '@deepseek-ai/dsh-client-ui-slots'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import { beginBuild, beginLoadAll, endBuild, endLoadAll, stopBuild, stopLoadAll } from './build.js'
import { copyToClipboard } from './clipboard.js'
import { BATCH, FILE_PAGE } from './constants.js'
import { mergeOlderDigest } from './extract.js'
import { formatTime, messageOf } from './format.js'
import { digestMarkdown } from './markdown.js'
import { NS } from './locales.js'
import { SessionCard } from './SessionCard.js'
import {
  aggregateMetrics, averageTtftMs, cacheHitPercent, formatDuration, formatExactTokens,
  formatPercent, formatTokenCount, formatTps, formatTtft, tokenTotal, type SessionMetrics,
} from './stats.js'
import { digestActions, getDigestStore, useDigestStore } from './store.js'
import styles from './digest.module.css'
import type { Digest, DigestEntry } from './types.js'

export interface DigestPageInjected {
  readSession: (
    sessionId: SessionId,
    cwd: string | undefined,
    signal?: AbortSignal,
    older?: boolean,
  ) => Promise<Digest>
  readAllSession: (
    sessionId: SessionId,
    cwd: string | undefined,
    signal?: AbortSignal,
    onPage?: (digest: Digest) => void,
  ) => Promise<Digest>
  openSession: (sessionId: SessionId) => void
  startSession: (
    workspaceId: WorkspaceView['workspaceId'],
    options: { prompt: string; whenDraftExists: 'append' },
  ) => void
  newSession: (workspaceId: WorkspaceView['workspaceId']) => void
  refreshProjections: (sessionId: SessionId) => Promise<void>
  getLocale: () => string
}

type DigestPageProps = PropsRuntime<'main'>
  & PropsLocale<typeof NS>
  & InjectFace<DigestPageInjected>

type CopyState = 'idle' | 'ok' | 'fail'

export function DigestPage({
  t, useWorkspaces, useSessions, useSessionStatus, readSession, readAllSession, openSession, startSession, newSession, refreshProjections, getLocale,
}: DigestPageProps): ReactElement {
  const store = useDigestStore()
  const { selectedWorkspaceId, digests, limits, fileReveal, reading, busySessionId, olderSessionId, loadAllSessionId } = store
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const [notice, setNotice] = useState<string | null>(null)
  const copyTimer = useRef<number | undefined>(undefined)
  const noticeTimer = useRef<number | undefined>(undefined)
  const locale = getLocale()
  const items = useWorkspaces(state => state.items)
  const archived = useWorkspaces(state => state.archivedSessionIds)
  const phase = useWorkspaces(state => state.phase)
  const byId = useSessions(state => state.byId)
  const projectionsBySession = useSessions(state => state.projectionsBySession)
  const statuses = useSessionStatus(state => state)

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
    const wanted = (selectedWorkspaceId ?? autoId) as WorkspaceView['workspaceId'] | null
    return items.find(item => item.workspaceId === wanted) ?? items[0] ?? null
  }, [items, selectedWorkspaceId, autoId])
  const activeId = active?.workspaceId ?? null
  const limit = active === null ? BATCH : (limits[active.workspaceId] ?? BATCH)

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

  const requestedStats = useRef<Set<SessionId>>(new Set())

  useEffect(() => {
    for (const summary of members) {
      if (requestedStats.current.has(summary.id)) continue
      requestedStats.current.add(summary.id)
      const values = projectionsBySession[summary.id]?.values
      if (values?.tokenUsage !== undefined && values?.sessionStats !== undefined) continue
      void refreshProjections(summary.id).catch(() => {})
    }
  }, [members, projectionsBySession, refreshProjections])

  const metricsBySession = useMemo(() => {
    const map = new Map<SessionId, SessionMetrics>()
    for (const summary of members) {
      const values = projectionsBySession[summary.id]?.values
      const tokenUsage = values?.tokenUsage ?? summary.projectionValues?.tokenUsage
      const sessionStats = values?.sessionStats
      if (tokenUsage !== undefined || sessionStats !== undefined) {
        map.set(summary.id, {
          ...(tokenUsage === undefined ? {} : { tokenUsage }),
          ...(sessionStats === undefined ? {} : { sessionStats }),
        })
      }
    }
    return map
  }, [members, projectionsBySession])

  const workspaceMetrics = useMemo(
    () => aggregateMetrics([...metricsBySession.values()]),
    [metricsBySession],
  )
  const statsLoading = useMemo(
    () => members.some(summary => projectionsBySession[summary.id]?.state === 'loading'),
    [members, projectionsBySession],
  )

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
    setCopyState('idle')
    setNotice(null)
  }, [activeId])

  useEffect(() => () => {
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
    const controller = beginBuild()
    if (controller === null) return
    digestActions.setReading({ done: 0, total: targets.length })
    for (const summary of targets) digestActions.setDigest(summary.id, { status: 'pending' })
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
        digestActions.setDigest(summary.id, { status: 'ok', digest, readAt: Date.now() })
      } catch (error) {
        if (controller.signal.aborted) {
          aborted = true
          break
        }
        digestActions.setDigest(summary.id, { status: 'error', message: messageOf(error) })
      }
      done += 1
      digestActions.setReading({ done, total: targets.length })
    }
    digestActions.clearPending(targets.map(summary => summary.id))
    endBuild(controller)
    digestActions.setReading(null)
    if (aborted) flash(t('stopped', { done, total: targets.length }))
  }

  const generate = (): void => {
    if (reading !== null || busySessionId !== null || active === null) return
    const targets = members.slice(0, limit)
    if (targets.length === 0) return
    void runTargets(targets)
  }

  const stop = (): void => {
    stopBuild()
  }

  const readOne = (summary: SessionSummary): void => {
    const snapshot = getDigestStore()
    if (snapshot.reading !== null || snapshot.busySessionId !== null) return
    digestActions.setBusySession(summary.id)
    digestActions.setDigest(summary.id, { status: 'pending' })
    readSession(summary.id, summary.cwd)
      .then((digest) => {
        digestActions.setDigest(summary.id, { status: 'ok', digest, readAt: Date.now() })
      })
      .catch((error: unknown) => {
        digestActions.setDigest(summary.id, { status: 'error', message: messageOf(error) })
      })
      .finally(() => { digestActions.setBusySession(null) })
  }

  const loadOlder = (summary: SessionSummary): void => {
    const snapshot = getDigestStore()
    const entry = snapshot.digests[summary.id]
    if (entry?.status !== 'ok' || !entry.digest.hasOlder) return
    if (snapshot.reading !== null || snapshot.busySessionId !== null) return
    digestActions.setBusySession(summary.id)
    digestActions.setOlderSession(summary.id)
    readSession(summary.id, summary.cwd, undefined, true)
      .then((older) => {
        const current = getDigestStore().digests[summary.id]
        if (current?.status !== 'ok') return
        const merged: DigestEntry = {
          ...current,
          digest: mergeOlderDigest(current.digest, older),
        }
        digestActions.setDigest(summary.id, merged)
      })
      .catch((error: unknown) => { flash(t('failed', { message: messageOf(error) })) })
      .finally(() => {
        digestActions.setOlderSession(null)
        digestActions.setBusySession(null)
      })
  }


  const loadAll = (summary: SessionSummary): void => {
    const snapshot = getDigestStore()
    const entry = snapshot.digests[summary.id]
    if (entry?.status !== 'ok' || !entry.digest.hasOlder) return
    if (snapshot.reading !== null || snapshot.busySessionId !== null) return
    const controller = beginLoadAll()
    if (controller === null) return
    digestActions.setBusySession(summary.id)
    digestActions.setLoadAllSession(summary.id)
    void (async () => {
      try {
        const final = await readAllSession(summary.id, summary.cwd, controller.signal, (next) => {
          const current = getDigestStore().digests[summary.id]
          if (current?.status === 'ok') {
            digestActions.setDigest(summary.id, { ...current, digest: next })
          }
        })
        if (controller.signal.aborted) return
        const current = getDigestStore().digests[summary.id]
        if (current?.status === 'ok') {
          digestActions.setDigest(summary.id, { ...current, digest: final })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          flash(t('failed', { message: messageOf(error) }))
        }
      } finally {
        digestActions.setLoadAllSession(null)
        digestActions.setBusySession(null)
        endLoadAll(controller)
      }
    })()
  }

  const stopLoadingAll = (): void => {
    stopLoadAll()
  }

  const markdown = (): string => {
    if (active === null) return ''
    return digestMarkdown(active, members, digests, t, locale)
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
    const text = digestMarkdown(active, members, digests, t, locale)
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

  const workspaceUsage = workspaceMetrics.tokenUsage
  const workspaceStats = workspaceMetrics.sessionStats
  const workspaceCache = workspaceUsage === undefined ? null : formatPercent(cacheHitPercent(workspaceUsage))
  const workspaceTtft = workspaceStats === undefined ? null : averageTtftMs(workspaceStats)
  const workspaceTtftText = workspaceTtft === null ? null : formatTtft(workspaceTtft, t)
  const workspaceTps = workspaceStats === undefined ? null : formatTps(workspaceStats.decodeTokens, workspaceStats.decodeMs, t)
  const workspaceModelTool = workspaceStats === undefined || (workspaceStats.llmMs === 0 && workspaceStats.toolMs === 0)
    ? null
    : `${workspaceStats.llmMs > 0 ? formatDuration(workspaceStats.llmMs, t) : '—'} / ${workspaceStats.toolMs > 0 ? formatDuration(workspaceStats.toolMs, t) : '—'}`
  const workspaceUsageTitle = workspaceUsage === undefined
    ? undefined
    : t('tokenBreakdown', {
      input: formatExactTokens(workspaceUsage.uncachedInputTokens, locale),
      cacheRead: formatExactTokens(workspaceUsage.cacheReadTokens, locale),
      cacheWrite: formatExactTokens(workspaceUsage.cacheWriteTokens, locale),
      output: formatExactTokens(workspaceUsage.outputTokens, locale),
    })
  const workspaceCoverageDone = Math.max(workspaceMetrics.tokenCoverage, workspaceMetrics.statsCoverage)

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
              onChange={(event) => { digestActions.selectWorkspace(event.target.value) }}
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
            disabled={active === null || members.length === 0 || reading !== null || busySessionId !== null}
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

              {workspaceUsage !== undefined || workspaceStats !== undefined ? (
                <section className={styles.workspaceStats} aria-label={t('workspaceStats')}>
                  <div className={styles.workspaceStatsHead}>
                    <h2 className={styles.sectionTitle}>{t('workspaceStats')}</h2>
                    <span className={styles.statsCoverage}>
                      {t('statsCoverage', { done: workspaceCoverageDone, total: members.length })}
                    </span>
                  </div>
                  <div className={styles.metricGrid}>
                    {workspaceUsage !== undefined && (
                      <div className={styles.metric} title={workspaceUsageTitle}>
                        <div className={styles.metricValue}>{formatTokenCount(tokenTotal(workspaceUsage))}</div>
                        <div className={styles.metricLabel}>{t('tokens')}</div>
                      </div>
                    )}
                    {workspaceCache !== null && (
                      <div className={styles.metric}>
                        <div className={styles.metricValue}>{workspaceCache}</div>
                        <div className={styles.metricLabel}>{t('cacheHit')}</div>
                      </div>
                    )}
                    {workspaceStats !== undefined && (
                      <div className={styles.metric}>
                        <div className={styles.metricValue}>{workspaceStats.turns} / {workspaceStats.steps}</div>
                        <div className={styles.metricLabel}>{t('turnsSteps')}</div>
                      </div>
                    )}
                    {workspaceModelTool !== null && (
                      <div className={styles.metric}>
                        <div className={styles.metricValue}>{workspaceModelTool}</div>
                        <div className={styles.metricLabel}>{t('modelTool')}</div>
                      </div>
                    )}
                    {workspaceTtftText !== null && (
                      <div className={styles.metric}>
                        <div className={styles.metricValue}>{workspaceTtftText}</div>
                        <div className={styles.metricLabel}>{t('ttft')}</div>
                      </div>
                    )}
                    {workspaceTps !== null && (
                      <div className={styles.metric}>
                        <div className={styles.metricValue}>{workspaceTps}</div>
                        <div className={styles.metricLabel}>{t('decodeSpeed')}</div>
                      </div>
                    )}
                  </div>
                </section>
              ) : statsLoading ? (
                <p className={styles.hint}>{t('statsLoading')}</p>
              ) : null}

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
                    metrics={metricsBySession.get(summary.id)}
                    locale={locale}
                    t={t}
                    busy={busySessionId !== null || reading !== null}
                    loadingOlder={olderSessionId === summary.id}
                    loadingAll={loadAllSessionId === summary.id}
                    fileLimit={fileReveal[summary.id] ?? FILE_PAGE}
                    onOpen={openSession}
                    onRead={readOne}
                    onLoadOlder={loadOlder}
                    onLoadAll={loadAll}
                    onStopLoadAll={stopLoadingAll}
                    onRevealFiles={(sessionId, count) => { digestActions.setFileReveal(sessionId, count) }}
                  />
                ))}
              </div>

              {limit < members.length && (
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => {
                    if (active !== null) {
                      digestActions.setLimit(active.workspaceId, Math.min(members.length, limit + BATCH))
                    }
                  }}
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
