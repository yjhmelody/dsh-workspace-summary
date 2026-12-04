/** One session card: identity, status, digest body, and actions. */
import type { ReactElement } from 'react'
import type { SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionStatus } from '@deepseek-ai/dsh-client-ui-session/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { FILE_PAGE } from './constants.js'
import { previewText, topTools } from './extract.js'
import { formatTime } from './format.js'
import {
  averageTtftMs, cacheHitPercent, formatDuration, formatExactTokens, formatPercent,
  formatTokenCount, formatTps, formatTtft, tokenTotal, type SessionMetrics,
} from './stats.js'
import type { Translate } from './locales.js'
import type { DigestEntry } from './types.js'
import styles from './digest.module.css'

export interface SessionCardProps {
  summary: SessionSummary
  entry: DigestEntry | undefined
  status: SessionStatus | undefined
  metrics: SessionMetrics | undefined
  locale: string | undefined
  busy: boolean
  loadingOlder: boolean
  loadingAll: boolean
  fileLimit: number
  t: Translate
  onOpen: (sessionId: SessionId) => void
  onRead: (summary: SessionSummary) => void
  onLoadOlder: (summary: SessionSummary) => void
  onLoadAll: (summary: SessionSummary) => void
  onStopLoadAll: () => void
  onRevealFiles: (sessionId: SessionId, count: number) => void
}

function Field({ label, text }: { label: string; text: string }): ReactElement {
  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      <p className={styles.text} title={text}>
        {text}
      </p>
    </div>
  )
}

export function SessionCard({
  summary,
  entry,
  status,
  metrics,
  locale,
  busy,
  loadingOlder,
  loadingAll,
  fileLimit,
  t,
  onOpen,
  onRead,
  onLoadOlder,
  onLoadAll,
  onStopLoadAll,
  onRevealFiles,
}: SessionCardProps): ReactElement {
  const running = typeof status?.running === 'boolean' ? status.running : summary.running
  const waiting = status?.pendingInteraction !== undefined
  const tone = waiting ? 'wait' : running ? 'run' : 'idle'
  const request = entry?.status === 'ok' && entry.digest.latestRequest.length > 0
    ? previewText(entry.digest.latestRequest) || entry.digest.latestRequest
    : ''
  const result = entry?.status === 'ok' && entry.digest.latestResult.length > 0
    ? previewText(entry.digest.latestResult) || entry.digest.latestResult
    : ''
  const actionLabel = entry?.status === 'ok'
    ? t('rebuild')
    : entry?.status === 'error' ? t('retry') : t('readOne')
  const files = entry?.status === 'ok' ? entry.digest.files : []
  const visibleFiles = files.slice(0, fileLimit)
  const usage = metrics?.tokenUsage
  const stats = metrics?.sessionStats
  const cacheHit = usage === undefined ? null : formatPercent(cacheHitPercent(usage))
  const ttft = stats === undefined ? null : averageTtftMs(stats)
  const ttftText = ttft === null ? null : formatTtft(ttft, t)
  const tps = stats === undefined ? null : formatTps(stats.decodeTokens, stats.decodeMs, t)
  const modelTool = stats === undefined || (stats.llmMs === 0 && stats.toolMs === 0)
    ? null
    : `${stats.llmMs > 0 ? formatDuration(stats.llmMs, t) : '—'} / ${stats.toolMs > 0 ? formatDuration(stats.toolMs, t) : '—'}`
  const usageTitle = usage === undefined
    ? undefined
    : t('tokenBreakdown', {
      input: formatExactTokens(usage.uncachedInputTokens, locale),
      cacheRead: formatExactTokens(usage.cacheReadTokens, locale),
      cacheWrite: formatExactTokens(usage.cacheWriteTokens, locale),
      output: formatExactTokens(usage.outputTokens, locale),
    })

  return (
    <article className={styles.card}>
      <div className={styles.cardHead}>
        <span className={styles.dot} data-tone={tone} aria-hidden="true" />
        <h2 className={styles.cardTitle} title={summary.displayTitle}>{summary.displayTitle}</h2>
        <span className={styles.time}>{formatTime(summary.updatedAt, locale)}</span>
        {running && <span className={styles.badge} data-tone="live">{t('running')}</span>}
        {waiting && <span className={styles.badge} data-tone="wait">{t('waiting')}</span>}
        {entry?.status === 'ok' && summary.updatedAt > entry.readAt && (
          <span className={styles.badge}>{t('newActivity')}</span>
        )}
      </div>

      {entry?.status === 'pending' && <p className={styles.muted}>{t('readingOne')}</p>}
      {entry?.status === 'error' && <p className={styles.error}>{t('failed', { message: entry.message })}</p>}
      {entry?.status === 'ok' && (
        <div>
          {request.length > 0 && <Field label={t('latestRequest')} text={request} />}
          {result.length > 0 && <Field label={t('latestResult')} text={result} />}
          {request.length === 0 && result.length === 0 && <p className={styles.muted}>{t('emptyDigest')}</p>}
          <div className={styles.meta}>
            <span>{t('messageCount', { user: entry.digest.humanCount, assistant: entry.digest.assistantCount })}</span>
            <span>{t('eventsLoaded', { n: entry.digest.eventCount })}</span>
            {entry.digest.toolCount > 0 && <span>{t('tools')}: {entry.digest.toolCount}</span>}
          </div>
          {topTools(entry.digest).length > 0 && (
            <div className={styles.chips}>
              {topTools(entry.digest).map(text => (
                <code className={styles.chip} key={text}>{text}</code>
              ))}
            </div>
          )}
          {visibleFiles.length > 0 && (
            <div className={styles.chips}>
              {visibleFiles.map(file => (
                <code className={styles.chip} key={file} title={file}>{file}</code>
              ))}
            </div>
          )}
          {(files.length > fileLimit || fileLimit > FILE_PAGE) && (
            <div className={styles.fileActions}>
              {files.length > fileLimit && (
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => onRevealFiles(summary.id, Math.min(files.length, fileLimit + FILE_PAGE))}
                >
                  {t('showMoreFiles', { n: Math.min(FILE_PAGE, files.length - fileLimit) })}
                </button>
              )}
              {fileLimit > FILE_PAGE && (
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => onRevealFiles(summary.id, FILE_PAGE)}
                >
                  {t('collapseFiles')}
                </button>
              )}
            </div>
          )}
        </div>
      )}

          {(usage !== undefined || stats !== undefined) && (
            <div className={styles.sessionMetrics}>
              {usage !== undefined && (
                <span className={styles.sessionMetric} title={usageTitle}>
                  <span className={styles.sessionMetricLabel}>{t('tokens')}</span>
                  <span className={styles.sessionMetricValue}>{formatTokenCount(tokenTotal(usage))}</span>
                </span>
              )}
              {cacheHit !== null && (
                <span className={styles.sessionMetric}>
                  <span className={styles.sessionMetricLabel}>{t('cacheHit')}</span>
                  <span className={styles.sessionMetricValue}>{cacheHit}</span>
                </span>
              )}
              {stats !== undefined && (
                <span className={styles.sessionMetric}>
                  <span className={styles.sessionMetricLabel}>{t('turnsSteps')}</span>
                  <span className={styles.sessionMetricValue}>{stats.turns} / {stats.steps}</span>
                </span>
              )}
              {modelTool !== null && (
                <span className={styles.sessionMetric}>
                  <span className={styles.sessionMetricLabel}>{t('modelTool')}</span>
                  <span className={styles.sessionMetricValue}>{modelTool}</span>
                </span>
              )}
              {ttftText !== null && (
                <span className={styles.sessionMetric}>
                  <span className={styles.sessionMetricLabel}>{t('ttft')}</span>
                  <span className={styles.sessionMetricValue}>{ttftText}</span>
                </span>
              )}
              {tps !== null && (
                <span className={styles.sessionMetric}>
                  <span className={styles.sessionMetricLabel}>{t('decodeSpeed')}</span>
                  <span className={styles.sessionMetricValue}>{tps}</span>
                </span>
              )}
            </div>
          )}
      <div className={styles.cardFoot}>
        <button type="button" className={styles.link} onClick={() => onOpen(summary.id)}>{t('open')}</button>
        <button type="button" className={styles.link} disabled={busy} onClick={() => onRead(summary)}>
          {actionLabel}
        </button>
        {entry?.status === 'ok' && entry.digest.hasOlder && (
          <>
            <button
              type="button"
              className={styles.link}
              disabled={busy}
              onClick={() => onLoadOlder(summary)}
            >
              {loadingOlder ? t('loadingOlder') : t('loadOlder')}
            </button>
            <button
              type="button"
              className={styles.link}
              disabled={busy && !loadingAll}
              onClick={() => {
                if (loadingAll) onStopLoadAll()
                else onLoadAll(summary)
              }}
            >
              {loadingAll ? t('stopLoadingAll') : t('loadAll')}
            </button>
          </>
        )}
      </div>
    </article>
  )
}
