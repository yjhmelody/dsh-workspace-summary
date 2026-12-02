/**
 * Plugin-lifetime state shared by every mount of the digest page.
 *
 * Switching panels unmounts the page; keeping the selection and built digests
 * here means reopening the panel resumes where the user left off. The store is
 * in memory only and resets when the plugin module reloads.
 */
import { useSyncExternalStore } from 'react'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { DigestEntry, DigestMap, ReadingState } from './types.js'

export interface DigestStoreState {
  selectedWorkspaceId: string | null
  digests: DigestMap
  limits: Record<string, number>
  fileReveal: Record<string, number>
  reading: ReadingState | null
  busySessionId: SessionId | null
  olderSessionId: SessionId | null
  loadAllSessionId: SessionId | null
}

const initialState: DigestStoreState = {
  selectedWorkspaceId: null,
  digests: {},
  limits: {},
  fileReveal: {},
  reading: null,
  busySessionId: null,
  olderSessionId: null,
  loadAllSessionId: null,
}

let state = initialState
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

/** Subscribe to any store mutation. */
export function subscribeDigestStore(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Read the current snapshot (stable until the next mutation). */
export function getDigestStore(): DigestStoreState {
  return state
}

function set(patch: Partial<DigestStoreState>): void {
  state = { ...state, ...patch }
  notify()
}

/** The store snapshot as a React subscription. */
export function useDigestStore(): DigestStoreState {
  return useSyncExternalStore(subscribeDigestStore, getDigestStore, getDigestStore)
}

/** Mutations used by the page and its async readers. */
export const digestActions = {
  selectWorkspace(workspaceId: string | null): void {
    set({ selectedWorkspaceId: workspaceId })
  },

  setDigest(sessionId: SessionId, entry: DigestEntry): void {
    set({ digests: { ...state.digests, [sessionId]: entry } })
  },

  setDigests(entries: readonly [SessionId, DigestEntry][]): void {
    const next = { ...state.digests }
    for (const [sessionId, entry] of entries) next[sessionId] = entry
    set({ digests: next })
  },

  clearDigest(sessionId: SessionId): void {
    const next = { ...state.digests }
    delete next[sessionId]
    set({ digests: next })
  },

  clearPending(sessionIds: readonly SessionId[]): void {
    let changed = false
    const next = { ...state.digests }
    for (const sessionId of sessionIds) {
      if (next[sessionId]?.status === 'pending') {
        delete next[sessionId]
        changed = true
      }
    }
    if (changed) set({ digests: next })
  },

  setReading(reading: ReadingState | null): void {
    set({ reading })
  },

  setBusySession(sessionId: SessionId | null): void {
    set({ busySessionId: sessionId })
  },

  setOlderSession(sessionId: SessionId | null): void {
    set({ olderSessionId: sessionId })
  },

  setLoadAllSession(sessionId: SessionId | null): void {
    set({ loadAllSessionId: sessionId })
  },

  setLimit(workspaceId: string, limit: number): void {
    set({ limits: { ...state.limits, [workspaceId]: limit } })
  },

  setFileReveal(sessionId: SessionId, count: number): void {
    set({ fileReveal: { ...state.fileReveal, [sessionId]: count } })
  },
}
