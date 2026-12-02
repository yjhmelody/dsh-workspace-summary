/** One extractive digest of a session's loaded event window. */
export interface Digest {
  turns: number
  userCount: number
  humanCount: number
  assistantCount: number
  toolCount: number
  errorCount: number
  toolNames: Record<string, number>
  files: string[]
  latestRequest: string
  latestResult: string
  requestAt: number
  resultAt: number
  firstAt: number
  lastAt: number
  eventCount: number
  /** Whether older events remain outside the loaded window. */
  hasOlder: boolean
}

/** Page-local state of one session's digest. */
export type DigestEntry =
  | { readonly status: 'pending' }
  | { readonly status: 'ok'; readonly digest: Digest; readonly readAt: number }
  | { readonly status: 'error'; readonly message: string }

/** Digest state keyed by Session id. */
export type DigestMap = Record<string, DigestEntry | undefined>

/** Build progress shared by the toolbar and the progress row. */
export interface ReadingState {
  done: number
  total: number
}
