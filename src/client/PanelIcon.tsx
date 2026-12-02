/** The sidebar glyph: a condensed document and a spark. */
import type { ReactElement } from 'react'
import type { SidebarPanelIconOwnerProps } from '@deepseek-ai/dsh-client-ui-sidebar/client'
import styles from './digest.module.css'

export function PanelIcon({ size }: SidebarPanelIconOwnerProps): ReactElement {
  return (
    <svg
      className={styles.glyph}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x={3.25}
        y={4.25}
        width={13.5}
        height={15.5}
        rx={3.2}
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <path
        d="M6.6 9.1h6.9M6.6 12.5h4.9M6.6 15.9h6.3"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <path
        d="M18.7 3.1l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z"
        fill="currentColor"
      />
    </svg>
  )
}
