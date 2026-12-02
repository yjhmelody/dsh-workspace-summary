/** The copyable Markdown form of one workspace digest. */
import { formatTime } from './format.js'
import { topTools } from './extract.js'
import type { Translate } from './locales.js'
import type { DigestMap } from './types.js'

export interface MarkdownWorkspace {
  title: string
  path: string
}

export interface MarkdownSession {
  id: string
  displayTitle: string
  updatedAt: number
}

/** Build the complete digest as Markdown, including unread sessions. */
export function digestMarkdown(
  workspace: MarkdownWorkspace,
  members: readonly MarkdownSession[],
  entries: DigestMap,
  t: Translate,
  locale: string | undefined,
): string {
  const lines: string[] = []
  lines.push('# ' + t('markdownTitle', { workspace: workspace.title }))
  lines.push('')
  lines.push('- ' + t('markdownPath') + ': `' + workspace.path + '`')
  lines.push('- ' + t('markdownTime') + ': ' + formatTime(Date.now(), locale))
  lines.push('- ' + t('markdownSessions') + ': ' + members.length)
  const readCount = members.filter(summary => entries[summary.id]?.status === 'ok').length
  lines.push('- ' + t('localNote', { done: readCount, total: members.length }))
  lines.push('')
  members.forEach((summary, index) => {
    const entry = entries[summary.id]
    lines.push('## ' + (index + 1) + '. ' + summary.displayTitle)
    lines.push('')
    if (entry?.status !== 'ok') {
      lines.push('- ' + t('notBuilt'))
      lines.push('')
      return
    }
    const digest = entry.digest
    const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()
    lines.push('- ' + t('updated', { time: formatTime(summary.updatedAt, locale) }))
    if (digest.latestRequest.length > 0) {
      lines.push('- ' + t('latestRequest') + ': ' + oneLine(digest.latestRequest))
    }
    if (digest.latestResult.length > 0) {
      lines.push('- ' + t('latestResult') + ': ' + oneLine(digest.latestResult))
    }
    lines.push('- ' + t('messageCount', { user: digest.humanCount, assistant: digest.assistantCount }))
    lines.push('- ' + t('eventsLoaded', { n: digest.eventCount }))
    if (digest.toolCount > 0) lines.push('- ' + t('tools') + ': ' + topTools(digest).join(', '))
    if (digest.files.length > 0) {
      lines.push('- ' + t('files') + ': ' + digest.files.map(file => '`' + file + '`').join(', '))
    }
    if (digest.hasOlder) lines.push('- ' + t('olderNotLoaded'))
    lines.push('')
  })
  return lines.join('\n')
}
