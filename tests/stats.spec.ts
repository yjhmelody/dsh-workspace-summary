import { describe, expect, it } from 'vitest'
import type { TokenUsageProjection } from '@deepseek-ai/dsh-token-meter/client'
import {
  aggregateMetrics, averageTtftMs, cacheHitPercent, formatDuration, formatPercent,
  formatTokenCount, formatTps, formatTtft, tokenTotal, type SessionStatsValue,
} from '../src/client/stats.js'
import { en, type Translate } from '../src/client/locales.js'

const t: Translate = ((key: keyof typeof en, params?: Record<string, string | number>) => {
  let value: string = en[key]
  if (params !== undefined) {
    for (const [name, replacement] of Object.entries(params)) {
      value = value.replaceAll(`{${name}}`, String(replacement))
    }
  }
  return value
}) as Translate

const usage: TokenUsageProjection = {
  uncachedInputTokens: 100,
  cacheReadTokens: 800,
  cacheWriteTokens: 100,
  outputTokens: 50,
}

const stats: SessionStatsValue = {
  turns: 2,
  steps: 3,
  llmMs: 4_000,
  toolMs: 1_500,
  ttftMs: 600,
  ttftSteps: 2,
  decodeMs: 2_000,
  decodeTokens: 400,
}

describe('token usage', () => {
  it('sums every billed bucket and reports the cache share', () => {
    expect(tokenTotal(usage)).toBe(1_050)
    expect(cacheHitPercent(usage)).toBe(80)
    expect(formatPercent(cacheHitPercent(usage))).toBe('80%')
  })

  it('has no cache hit without billed input', () => {
    const empty = { ...usage, uncachedInputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
    expect(cacheHitPercent(empty)).toBeNull()
  })
})

describe('aggregation', () => {
  it('sums available metrics and reports coverage', () => {
    const result = aggregateMetrics([
      { tokenUsage: usage, sessionStats: stats },
      { tokenUsage: usage },
      {},
    ])
    expect(result.tokenCoverage).toBe(2)
    expect(result.statsCoverage).toBe(1)
    expect(result.tokenUsage?.uncachedInputTokens).toBe(200)
    expect(result.tokenUsage?.outputTokens).toBe(100)
    expect(result.sessionStats?.turns).toBe(2)
    expect(result.sessionStats?.steps).toBe(3)
    expect(result.sessionStats?.llmMs).toBe(4_000)
    expect(averageTtftMs(result.sessionStats!)).toBe(300)
  })
})

describe('formatting', () => {
  it('compacts token counts', () => {
    expect(formatTokenCount(0)).toBe('0')
    expect(formatTokenCount(999)).toBe('999')
    expect(formatTokenCount(1_234)).toBe('1.2K')
    expect(formatTokenCount(1_234_567)).toBe('1.2M')
  })

  it('formats short and long durations', () => {
    expect(formatDuration(32_000, t)).toBe('32s')
    expect(formatDuration(78_000, t)).toBe('1m 18s')
  })

  it('formats TTFT with hundredths of a second', () => {
    expect(formatTtft(600, t)).toBe('0.60s')
    expect(formatTtft(1_050, t)).toBe('1.05s')
    expect(formatTtft(1_234, t)).toBe('1.23s')
  })

  it('formats decode speed', () => {
    expect(formatTps(1_000, 5_000, t)).toBe('200 tok/s')
    expect(formatTps(0, 5_000, t)).toBeNull()
  })
})
