import { describe, expect, it } from 'vitest'
import {
  clip, foldEvents, mergeOlderDigest, normalizePath, previewText, textOf, topTools, type DigestEvent,
} from '../src/client/extract.js'

const events: DigestEvent[] = [
  { type: 'turn/start', time: 1_000, data: {} },
  {
    type: 'user/message',
    time: 1_001,
    data: { source: { kind: 'user' }, content: [{ type: 'text', text: '  Fix the bug  ' }] },
  },
  {
    type: 'assistant/message',
    time: 1_002,
    data: { message: { content: [{ type: 'text', text: 'Done.' }] } },
  },
  {
    type: 'tool/call',
    time: 1_003,
    data: { name: 'read', arguments: JSON.stringify({ file_path: '/repo/src/a.ts' }) },
  },
  {
    type: 'tool/call',
    time: 1_004,
    data: { name: 'edit', arguments: JSON.stringify({ path: '/repo/src/b.ts' }) },
  },
  { type: 'tool/result', time: 1_005, data: { message: { isError: true } } },
]

describe('foldEvents', () => {
  it('collects intent, result, tool metadata, and workspace files', () => {
    const digest = foldEvents(events, '/repo', false)
    expect(digest.humanCount).toBe(1)
    expect(digest.latestRequest).toBe('Fix the bug')
    expect(digest.latestResult).toBe('Done.')
    expect(digest.toolCount).toBe(2)
    expect(digest.toolNames).toEqual({ read: 1, edit: 1 })
    expect(digest.files).toEqual(['src/a.ts', 'src/b.ts'])
    expect(digest.errorCount).toBe(1)
    expect(digest.turns).toBe(1)
    expect(digest.firstAt).toBe(1_000)
    expect(digest.lastAt).toBe(1_005)
    expect(digest.hasOlder).toBe(false)
  })

  it('ignores injected user messages', () => {
    const digest = foldEvents([
      {
        type: 'user/message',
        time: 1,
        data: { source: { kind: 'system-prompt' }, content: [{ type: 'text', text: 'injected' }] },
      },
    ], undefined, false)
    expect(digest.userCount).toBe(1)
    expect(digest.humanCount).toBe(0)
    expect(digest.latestRequest).toBe('')
  })
})

describe('normalizePath', () => {
  it('relativizes paths under the session workspace', () => {
    expect(normalizePath('/repo/src/a.ts', '/repo')).toBe('src/a.ts')
  })

  it('drops absolute paths outside the workspace and shared tooling', () => {
    expect(normalizePath('/other/src/a.ts', '/repo')).toBeNull()
    expect(normalizePath('/Applications/DeepSeek Harness.app/Contents/Resources/app.asar/x.ts', '/repo')).toBeNull()
  })

  it('keeps relative file-looking paths and rejects prose', () => {
    expect(normalizePath('src/a.ts', '/repo')).toBe('src/a.ts')
    expect(normalizePath('README.md', '/repo')).toBe('README.md')
    expect(normalizePath('not a path with spaces', '/repo')).toBeNull()
  })
})

describe('previewText', () => {
  it('strips headings, emphasis, links, and table separators', () => {
    const preview = previewText('## Answer\n\n**bold** and `code` and [link](https://x.test)\n\n| a | b |\n| --- | --- |\n| 1 | 2 |')
    expect(preview).not.toContain('##')
    expect(preview).not.toContain('**')
    expect(preview).not.toContain('https://')
    expect(preview).not.toContain('---')
    expect(preview).toContain('bold')
    expect(preview).toContain('a · b')
  })
})

describe('small helpers', () => {
  it('joins text blocks and ignores non-text blocks', () => {
    expect(textOf([{ type: 'text', text: 'a' }, { type: 'image' }, { type: 'text', text: 'b' }])).toBe('a\nb')
  })

  it('bounds long strings with an ellipsis', () => {
    expect(clip('abcdef', 4)).toBe('abc…')
    expect(clip('abc', 4)).toBe('abc')
  })

  it('orders tools by descending count and caps the list', () => {
    const digest = foldEvents([
      { type: 'tool/call', data: { name: 'a' } },
      { type: 'tool/call', data: { name: 'a' } },
      { type: 'tool/call', data: { name: 'b' } },
    ], undefined, false)
    expect(topTools(digest)).toEqual(['a ×2', 'b ×1'])
  })
})


describe('pagination', () => {
  it('keeps every file instead of stopping at eight', () => {
    const calls: DigestEvent[] = Array.from({ length: 9 }, (_, index) => ({
      type: 'tool/call',
      data: { name: 'read', arguments: JSON.stringify({ file_path: `/repo/src/f${index}.ts` }) },
    }))
    const digest = foldEvents(calls, '/repo', true)
    expect(digest.files).toHaveLength(9)
    expect(digest.hasOlder).toBe(true)
  })

  it('merges an older page without replacing the newest request or result', () => {
    const base = foldEvents([
      { type: 'user/message', time: 20, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'new request' }] } },
      { type: 'assistant/message', time: 21, data: { message: { content: [{ type: 'text', text: 'new result' }] } } },
      { type: 'tool/call', time: 22, data: { name: 'read', arguments: JSON.stringify({ file_path: '/repo/a.ts' }) } },
    ], '/repo', true)
    const older = foldEvents([
      { type: 'user/message', time: 10, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'old request' }] } },
      { type: 'tool/call', time: 11, data: { name: 'edit', arguments: JSON.stringify({ file_path: '/repo/b.ts' }) } },
    ], '/repo', false)
    const merged = mergeOlderDigest(base, older)
    expect(merged.latestRequest).toBe('new request')
    expect(merged.latestResult).toBe('new result')
    expect(merged.humanCount).toBe(2)
    expect(merged.toolNames).toEqual({ read: 1, edit: 1 })
    expect(merged.files).toEqual(['a.ts', 'b.ts'])
    expect(merged.firstAt).toBe(10)
    expect(merged.eventCount).toBe(5)
    expect(merged.hasOlder).toBe(false)
  })
})
