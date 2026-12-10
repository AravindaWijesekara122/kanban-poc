import { useCallback, useState, type ReactNode } from 'react'
import { AnnouncerContext, type Politeness } from '../context/contexts'

/** Visually hidden aria-live regions for drag-and-drop moves, rollbacks and sync events. */
export function LiveAnnouncerProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Record<Politeness, string>>({ polite: '', assertive: '' })

  const announce = useCallback((message: string, politeness: Politeness = 'polite') => {
    // Clear first so repeating the same sentence is announced again.
    setMessages((m) => ({ ...m, [politeness]: '' }))
    requestAnimationFrame(() => setMessages((m) => ({ ...m, [politeness]: message })))
  }, [])

  return (
    <AnnouncerContext value={announce}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {messages.polite}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {messages.assertive}
      </div>
    </AnnouncerContext>
  )
}
