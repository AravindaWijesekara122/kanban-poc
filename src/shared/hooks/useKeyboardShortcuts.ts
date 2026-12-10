import { useEffect, useEffectEvent } from 'react'
import { isEditableTarget, isMac } from '../lib/utils'

export interface Shortcut {
  /** `KeyboardEvent.key`, compared case-insensitively. */
  key: string
  /** ⌘ on macOS, Ctrl elsewhere. */
  mod?: boolean
  shift?: boolean
  /** Fire even while focus is in an input/textarea (e.g. ⌘K). */
  allowInInputs?: boolean
  enabled?: boolean
  handler: (event: KeyboardEvent) => void
}

function matches(event: KeyboardEvent, s: Shortcut): boolean {
  const mod = isMac ? event.metaKey : event.ctrlKey
  if (Boolean(s.mod) !== mod) return false
  if (s.shift !== undefined && s.shift !== event.shiftKey) return false
  if (!s.mod && (event.metaKey || event.ctrlKey || event.altKey)) return false
  return event.key.toLowerCase() === s.key.toLowerCase()
}

/**
 * Global keyboard shortcuts. The window listener is attached exactly once; the latest
 * shortcut list is read through an Effect Event, so re-renders never re-subscribe.
 */
export function useKeyboardShortcuts(shortcuts: readonly Shortcut[]): void {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return
    const typing = isEditableTarget(event.target)
    for (const shortcut of shortcuts) {
      if (shortcut.enabled === false) continue
      if (typing && !shortcut.allowInInputs) continue
      if (!matches(event, shortcut)) continue
      event.preventDefault()
      shortcut.handler(event)
      return
    }
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}
