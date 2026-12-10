import { useLayoutEffect, useRef, type RefObject } from 'react'

export type Anchor = { type: 'point'; x: number; y: number } | { type: 'element'; ref: RefObject<HTMLElement | null> }

export type Placement = 'bottom-start' | 'bottom-end'

const MARGIN = 8

/**
 * Positions a floating element next to an anchor and clamps it inside the viewport.
 * Runs in a layout effect and writes styles directly, so the menu never paints at the
 * wrong spot (no flicker) and no extra render is needed.
 */
export function useFloatingPosition<T extends HTMLElement>(anchor: Anchor, placement: Placement = 'bottom-start'): RefObject<T | null> {
  const ref = useRef<T | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const compute = () => {
      const rect = el.getBoundingClientRect()
      let top: number
      let left: number
      let anchorTop: number
      if (anchor.type === 'point') {
        top = anchor.y
        left = anchor.x
        anchorTop = anchor.y
      } else {
        const a = anchor.ref.current?.getBoundingClientRect()
        if (!a) return
        top = a.bottom + 4
        left = placement === 'bottom-end' ? a.right - rect.width : a.left
        anchorTop = a.top
      }
      if (left + rect.width > window.innerWidth - MARGIN) left = window.innerWidth - rect.width - MARGIN
      if (top + rect.height > window.innerHeight - MARGIN) top = Math.max(MARGIN, anchorTop - rect.height - 4)
      el.style.left = `${Math.max(MARGIN, left)}px`
      el.style.top = `${Math.max(MARGIN, top)}px`
      el.style.visibility = 'visible'
    }
    compute()
    window.addEventListener('resize', compute)
    window.addEventListener('scroll', compute, true)
    return () => {
      window.removeEventListener('resize', compute)
      window.removeEventListener('scroll', compute, true)
    }
  }, [anchor, placement])

  return ref
}
