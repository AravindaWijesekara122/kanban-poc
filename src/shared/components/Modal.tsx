import { X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { cn } from '../lib/utils'
import { Portal } from './Portal'

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
} as const

interface ModalProps {
  title: ReactNode
  description?: ReactNode
  onClose: () => void
  children: ReactNode
  size?: keyof typeof SIZES
  /** Hide the visual header but keep the accessible name. */
  bare?: boolean
}

export function Modal({ title, description, onClose, children, size = 'md', bare = false }: ModalProps) {
  const titleId = useId()
  const descriptionId = useId()
  const trapRef = useFocusTrap<HTMLDivElement>()

  return (
    <Portal>
      <div
        className="fixed inset-0 z-50 flex animate-fade-in items-start justify-center overflow-y-auto bg-black/40 p-4 pt-[8vh] backdrop-blur-[1px]"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose()
        }}
      >
        <div
          ref={trapRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descriptionId : undefined}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              onClose()
            }
          }}
          className={cn('panel w-full animate-scale-in outline-none', SIZES[size])}
        >
          {bare ? (
            <h2 id={titleId} className="sr-only">
              {title}
            </h2>
          ) : (
            <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5">
              <div className="min-w-0">
                <h2 id={titleId} className="text-[15px] font-semibold text-fg">
                  {title}
                </h2>
                {description && (
                  <p id={descriptionId} className="mt-0.5 text-xs text-fg-muted">
                    {description}
                  </p>
                )}
              </div>
              <button type="button" className="btn btn-ghost btn-icon btn-sm -mr-2" onClick={onClose} aria-label="Close dialog">
                <X className="size-4" aria-hidden />
              </button>
            </header>
          )}
          {children}
        </div>
      </div>
    </Portal>
  )
}

export function ModalBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('px-5 py-4', className)}>{children}</div>
}

export function ModalFooter({ children }: { children: ReactNode }) {
  return <footer className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">{children}</footer>
}
