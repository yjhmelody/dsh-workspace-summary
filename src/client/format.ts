/** Date/time and error-message formatting shared by the UI. */

const formatters = new Map<string, Intl.DateTimeFormat>()

/** A locale-specific date/time formatter, cached across renders. */
function timeFormatter(locale: string | undefined): Intl.DateTimeFormat {
  const key = locale ?? ''
  let formatter = formatters.get(key)
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat(key === '' ? undefined : key, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    formatters.set(key, formatter)
  }
  return formatter
}

/** Format one epoch-millisecond timestamp for the page and Markdown. */
export function formatTime(value: number | undefined, locale: string | undefined): string {
  if (value === undefined || !Number.isFinite(value) || value <= 0) return ''
  return timeFormatter(locale).format(new Date(value))
}

/** The readable error text of a thrown value. */
export function messageOf(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) return error.message
  return String(error)
}
