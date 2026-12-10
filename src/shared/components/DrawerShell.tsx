import { useId, type ReactNode } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { Portal } from './Portal'

interface DrawerShellProps {
  label: string
  onClose: () => void
  children: ReactNode
}

/**
 * Slide-over container rendered in a portal. It lives *outside* the lazy/Suspense boundary of
 * its content so the panel, focus trap and animation stay mounted while the chunk loads.
 */
export function DrawerShell({ label, onClose, children }: DrawerShellProps) {
  const labelId = useId()
  const trapRef = useFocusTrap<HTMLDivElement>()

  return (
    <Portal>
      <div className="fixed inset-0 z-40 animate-fade-in bg-black/25" aria-hidden onMouseDown={onClose} />
      <aside
        ref={trapRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
          }
        }}
        className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[640px] animate-slide-in-right flex-col border-l border-line bg-surface shadow-2xl shadow-black/20 outline-none"
      >
        <h2 id={labelId} className="sr-only">
          {label}
        </h2>
        {children}
      </aside>
    </Portal>
  )
}
