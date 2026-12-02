/**
 * One stylesheet tag for the plugin, removed when the bundle unmounts.
 * The CSS Module build step calls `upsertDigestStyle` once per bundle load.
 */

const STYLE_ID = 'workspace-context-digest'
const SELECTOR = `style[data-plugin-css="${STYLE_ID}"]`

/** Create or update the plugin stylesheet when a document exists. */
export function upsertDigestStyle(css: string): void {
  if (typeof document === 'undefined') return
  const existing = document.querySelector<HTMLStyleElement>(SELECTOR)
  const tag = existing ?? document.createElement('style')
  tag.dataset.pluginCss = STYLE_ID
  if (tag.textContent !== css) tag.textContent = css
  if (existing === null) document.head.appendChild(tag)
}

/** Keep the stylesheet mounted for one plugin activation and clean it up. */
export function acquireDigestStyle(): () => void {
  if (typeof document === 'undefined') return () => undefined
  const tag = document.querySelector<HTMLStyleElement>(SELECTOR)
  if (tag === null) return () => undefined
  const count = Number(tag.dataset.pluginMounts ?? '0')
  tag.dataset.pluginMounts = String(Number.isSafeInteger(count) && count >= 0 ? count + 1 : 1)
  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    const current = Number(tag.dataset.pluginMounts ?? '1')
    if (current <= 1) tag.remove()
    else tag.dataset.pluginMounts = String(current - 1)
  }
}
