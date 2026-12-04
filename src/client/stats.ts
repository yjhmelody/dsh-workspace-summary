/**
 * Whole-session statistics and token usage.
 *
 * `sessionStats` and `tokenUsage` are Host projections over the complete
 * durable log, so paging and compaction do not change them. The digest panel
 * reads them per Session and sums the available values for the workspace.
 */
import type { TokenUsageProjection } from '@deepseek-ai/dsh-token-meter/client'
import type {} from '@deepseek-ai/dsh-session-stats/client'
import type { Translate } from './locales.js'

/** Whole-log session figures served by the `sessionStats` projection. */
export interface SessionStatsValue {
  turns: number
  steps: number
  llmMs: number
  toolMs: number
  ttftMs: number
  ttftSteps: number
  decodeMs: number
  decodeTokens: number
}

/** The statistics available for one Session. */
export interface SessionMetrics {
  tokenUsage?: TokenUsageProjection
  sessionStats?: SessionStatsValue
}

/** Sums of the statistics available for a workspace. */
export interface WorkspaceMetrics {
  tokenUsage?: TokenUsageProjection
  sessionStats?: SessionStatsValue
  /** Sessions contributing token usage. */
  tokenCoverage: number
  /** Sessions contributing whole-log session statistics. */
  statsCoverage: number
}

const ZERO_USAGE: TokenUsageProjection = {
  uncachedInputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
}

const ZERO_STATS: SessionStatsValue = {
  turns: 0,
  steps: 0,
  llmMs: 0,
  toolMs: 0,
  ttftMs: 0,
  ttftSteps: 0,
  decodeMs: 0,
  decodeTokens: 0,
}

/** Billed prompt-side buckets: uncached input, cache reads, cache writes. */
export function billedInputTokens(usage: TokenUsageProjection): number {
  return usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
}

/** Every billed input bucket plus output. */
export function tokenTotal(usage: TokenUsageProjection): number {
  return billedInputTokens(usage) + usage.outputTokens
}

/** Cache-read share of billed input; null when nothing was billed. */
export function cacheHitPercent(usage: TokenUsageProjection): number | null {
  const billed = billedInputTokens(usage)
  if (billed === 0) return null
  return (usage.cacheReadTokens / billed) * 100
}

/** Average first-token latency in ms; null without a recorded TTFT. */
export function averageTtftMs(stats: SessionStatsValue): number | null {
  return stats.ttftSteps > 0 ? stats.ttftMs / stats.ttftSteps : null
}

/** Sum two usage projections. */
function addUsage(left: TokenUsageProjection, right: TokenUsageProjection): TokenUsageProjection {
  return {
    uncachedInputTokens: left.uncachedInputTokens + right.uncachedInputTokens,
    outputTokens: left.outputTokens + right.outputTokens,
    cacheReadTokens: left.cacheReadTokens + right.cacheReadTokens,
    cacheWriteTokens: left.cacheWriteTokens + right.cacheWriteTokens,
  }
}

/** Sum two session-stat values. */
function addStats(left: SessionStatsValue, right: SessionStatsValue): SessionStatsValue {
  return {
    turns: left.turns + right.turns,
    steps: left.steps + right.steps,
    llmMs: left.llmMs + right.llmMs,
    toolMs: left.toolMs + right.toolMs,
    ttftMs: left.ttftMs + right.ttftMs,
    ttftSteps: left.ttftSteps + right.ttftSteps,
    decodeMs: left.decodeMs + right.decodeMs,
    decodeTokens: left.decodeTokens + right.decodeTokens,
  }
}

/** Aggregate every available Session metric, reporting how many contributed. */
export function aggregateMetrics(metrics: readonly SessionMetrics[]): WorkspaceMetrics {
  let usage: TokenUsageProjection | undefined
  let stats: SessionStatsValue | undefined
  let tokenCoverage = 0
  let statsCoverage = 0
  for (const metric of metrics) {
    if (metric.tokenUsage !== undefined) {
      usage = usage === undefined ? metric.tokenUsage : addUsage(usage, metric.tokenUsage)
      tokenCoverage += 1
    }
    if (metric.sessionStats !== undefined) {
      stats = stats === undefined ? metric.sessionStats : addStats(stats, metric.sessionStats)
      statsCoverage += 1
    }
  }
  return {
    ...(usage === undefined ? {} : { tokenUsage: usage }),
    ...(stats === undefined ? {} : { sessionStats: stats }),
    tokenCoverage,
    statsCoverage,
  }
}

/** Compact token count used in tiles and cards. */
export function formatTokenCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  const trim = (scaled: number, unit: string): string =>
    `${Math.round(scaled * 10) / 10}`.replace(/\.0$/, '') + unit
  if (value >= 999_950_000) return trim(value / 1_000_000_000, 'B')
  if (value >= 999_950) return trim(value / 1_000_000, 'M')
  if (value >= 999.5) return trim(value / 1_000, 'K')
  return String(value)
}

/** Exact token count for tooltips and accessible labels. */
export function formatExactTokens(value: number, locale: string | undefined): string {
  return new Intl.NumberFormat(locale === undefined || locale === '' ? undefined : locale).format(value)
}

/** One-decimal percentage, dropping a trailing `.0`. */
export function formatPercent(value: number | null): string | null {
  if (value === null || !Number.isFinite(value)) return null
  return `${Math.round(value * 10) / 10}`.replace(/\.0$/, '') + '%'
}

/** Compact duration: fractional seconds under a minute, then minutes/seconds. */
export function formatDuration(ms: number, t: Translate): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  const seconds = ms / 1_000
  if (seconds < 60) {
    return t('durationSeconds', { seconds: Math.round(seconds * 10) / 10 })
  }
  const whole = Math.round(seconds)
  return t('durationMinutes', {
    minutes: Math.floor(whole / 60),
    seconds: whole % 60,
  })
}

/** First-token latency with hundredths of a second. */
export function formatTtft(ms: number, t: Translate): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  return t('durationSeconds', { seconds: (Math.round(ms / 10) / 100).toFixed(2) })
}

/** Decode speed label; null without a timed decode. */
export function formatTps(tokens: number, ms: number, t: Translate): string | null {
  if (!Number.isFinite(ms) || ms <= 0 || tokens <= 0) return null
  return t('tokensPerSecond', { tps: Math.round(tokens / (ms / 1_000)) })
}

export { ZERO_STATS, ZERO_USAGE }
