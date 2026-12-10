import { useCallback } from 'react'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',')

function focusableWithin(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.getClientRects().length > 0 && !el.closest('[inert]'),
  )
}

/**
 * Returns a ref callback (React 19 ref-with-cleanup) that traps Tab focus inside the node,
 * focuses `[data-autofocus]` or the first focusable element on mount, and restores focus to
 * the previously focused element when the node unmounts.
 */
export function useFocusTrap<T extends HTMLElement>(): (node: T | null) => (() => void) | undefined {
  return useCallback((node: T | null) => {
    if (!node) return undefined
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const initial = node.querySelector<HTMLElement>('[data-autofocus]') ?? focusableWithin(node)[0] ?? node
    requestAnimationFrame(() => {
      if (!node.contains(document.activeElement)) initial.focus({ preventScroll: true })
    })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const items = focusableWithin(node)
      if (items.length === 0) {
        event.preventDefault()
        node.focus()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || !node.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !node.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }

    node.addEventListener('keydown', onKeyDown)
    return () => {
      node.removeEventListener('keydown', onKeyDown)
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true })
    }
  }, [])
}
