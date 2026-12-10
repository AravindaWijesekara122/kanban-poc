import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Renders children into `document.body`, outside any overflow/stacking context. */
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body)
}
