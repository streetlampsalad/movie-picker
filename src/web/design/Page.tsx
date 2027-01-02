import type { ReactNode } from 'react'
import styles from './Page.module.css'

/** A screen of words and controls: a heading, what scrolls, and actions that stay at the bottom. */
export function Page({
  heading,
  art,
  top,
  footer,
  children,
}: {
  heading: string
  /** A picture above the heading. */
  art?: ReactNode
  top?: ReactNode
  footer?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className={styles.page}>
      {top}
      {/* Focusable, so that a keyboard can scroll it. */}
      <div className={styles.scroll} tabIndex={0}>
        <div className={styles.content}>
          {art}
          <h1>{heading}</h1>
          {children}
        </div>
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  )
}
