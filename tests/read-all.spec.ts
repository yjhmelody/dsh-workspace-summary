import { describe, expect, it } from 'vitest'
import type {
  SessionEventLikeEntry, SessionReference,
} from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import {
  readAllSessionDigest, type DigestEvent, type SessionDigestContext,
} from '../src/client/extract.js'
import type { Digest } from '../src/client/types.js'

function entry(seq: number, type: string, data: DigestEvent['data'] = {}): SessionEventLikeEntry {
  return {
    type: 'event',
    event: { type, seq, time: seq * 1_000, data },
  } as unknown as SessionEventLikeEntry
}

const tail = [
  entry(5, 'user/message', { source: { kind: 'user' }, content: [{ type: 'text', text: 'new request' }] }),
  entry(6, 'assistant/message', { message: { content: [{ type: 'text', text: 'new result' }] } }),
]
const middle = [
  entry(3, 'user/message', { source: { kind: 'user' }, content: [{ type: 'text', text: 'older request' }] }),
  entry(4, 'tool/call', { name: 'read', arguments: JSON.stringify({ file_path: '/repo/a.ts' }) }),
]
const oldest = [
  entry(1, 'user/message', { source: { kind: 'user' }, content: [{ type: 'text', text: 'oldest request' }] }),
  entry(2, 'assistant/message', { message: { content: [{ type: 'text', text: 'oldest result' }] } }),
]
const pages = [tail, middle, oldest]

function fakeContext(pages: readonly (readonly SessionEventLikeEntry[])[]): SessionDigestContext {
  return {
    sessions: {
      async using<T>(
        _target: SessionId,
        _options: { source: 'controllerOperation'; signal?: AbortSignal },
        operation: (reference: SessionReference) => T | Promise<T>,
      ): Promise<T> {
        let index = 0
        const window = {
          entries: pages[0] ?? [],
          hasMore: pages.length > 1,
          revision: 1,
          change: { kind: 'replace' as const, entries: [] },
        }
        const session = {
          async loadOlder(): Promise<void> {
            index += 1
            const page = pages[index]
            if (page === undefined) {
              window.hasMore = false
              return
            }
            window.entries = [...page, ...window.entries]
            window.hasMore = index < pages.length - 1
            window.revision += 1
          },
        }
        const eventSource = { getSnapshot: () => window }
        return operation({
          binding: { session, eventSource },
        } as unknown as SessionReference)
      },
    },
  }
}

describe('readAllSessionDigest', () => {
  it('loads every older page once and reports progress', async () => {
    const counts: number[] = []
    const initial = { hasOlder: true } as Digest
    const digest = await readAllSessionDigest(
      fakeContext(pages),
      'session' as SessionId,
      '/repo',
      undefined,
      (page) => { counts.push(page.eventCount) },
    )
    expect(counts).toEqual([2, 4, 6])
    expect(digest.eventCount).toBe(6)
    expect(digest.hasOlder).toBe(false)
    expect(digest.latestRequest).toBe('new request')
    expect(digest.latestResult).toBe('new result')
    expect(digest.humanCount).toBe(3)
    expect(digest.assistantCount).toBe(2)
    expect(digest.toolCount).toBe(1)
    expect(digest.firstAt).toBe(1_000)
    expect(initial.hasOlder).toBe(true)
  })

  it('stops between pages when aborted', async () => {
    const controller = new AbortController()
    const counts: number[] = []
    await expect(readAllSessionDigest(
      fakeContext(pages),
      'session' as SessionId,
      '/repo',
      controller.signal,
      (page) => {
        counts.push(page.eventCount)
        controller.abort()
      },
    )).rejects.toThrow('aborted')
    expect(counts).toEqual([2])
  })

  it('finishes immediately when the window has no older pages', async () => {
    const digest = await readAllSessionDigest(
      fakeContext([tail]),
      'session' as SessionId,
      '/repo',
    )
    expect(digest.eventCount).toBe(2)
    expect(digest.hasOlder).toBe(false)
  })
})
