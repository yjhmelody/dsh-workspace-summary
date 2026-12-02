import { describe, expect, it } from 'vitest'
import { en, type LocaleKey, type Translate } from '../src/client/locales.js'
import { digestMarkdown } from '../src/client/markdown.js'
import type { Digest, DigestMap } from '../src/client/types.js'

const t: Translate = (key: LocaleKey, params) => {
  const template = en[key]
  if (params === undefined) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match)
}

const digest: Digest = {
  turns: 1,
  userCount: 1,
  humanCount: 1,
  assistantCount: 1,
  toolCount: 2,
  errorCount: 0,
  toolNames: { read: 2 },
  files: ['src/a.ts'],
  latestRequest: 'line one\nline two',
  latestResult: 'done',
  requestAt: 1,
  resultAt: 2,
  firstAt: 1,
  lastAt: 2,
  eventCount: 4,
  hasOlder: false,
}

describe('digestMarkdown', () => {
  it('renders the workspace header, built sessions, and unread sessions', () => {
    const entries: DigestMap = {
      s1: { status: 'ok', digest, readAt: 10 },
    }
    const markdown = digestMarkdown(
      { title: 'demo', path: '/repo' },
      [
        { id: 's1', displayTitle: 'First', updatedAt: 1_000 },
        { id: 's2', displayTitle: 'Second', updatedAt: 2_000 },
      ],
      entries,
      t,
      'en',
    )
    expect(markdown).toContain('# Workspace context digest: demo')
    expect(markdown).toContain('Directory: `/repo`')
    expect(markdown).toContain('## 1. First')
    expect(markdown).toContain('Latest request: line one line two')
    expect(markdown).toContain('Tool calls: read ×2')
    expect(markdown).toContain('Files: `src/a.ts`')
    expect(markdown).toContain('## 2. Second')
    expect(markdown).toContain('- Not built yet.')
  })

  it('notes that older events are still available', () => {
    const markdown = digestMarkdown(
      { title: 'demo', path: '/repo' },
      [{ id: 's1', displayTitle: 'First', updatedAt: 1_000 }],
      { s1: { status: 'ok', digest: { ...digest, hasOlder: true }, readAt: 10 } },
      t,
      'en',
    )
    expect(markdown).toContain('Older events are not loaded')
  })
})
