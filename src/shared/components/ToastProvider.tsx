import { CircleCheck, Info, TriangleExclamationPoint, X, OctagonExclamationPoint } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ToastContext, type ToastApi, type ToastOptions, type ToastTone } from '../context/contexts'
import { cn, uid } from '../lib/utils'
import { Portal } from './Portal'

interface ToastRecord extends ToastOptions {
  id: string
  tone: ToastTone
}

const MAX_TOASTS = 4

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([])

  const dismiss = useCallback((id: string) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const toast = useCallback((options: ToastOptions) => {
    const id = uid('t-')
    const record: ToastRecord = { ...options, tone: options.tone ?? 'info', id }
    setToasts((list) => [...list, record].slice(-MAX_TOASTS))
    return id
  }, [])

  const api = useMemo<ToastApi>(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext value={api}>
      {children}
      <Portal>
        <section
          aria-label="Notifications"
          className="pointer-events-none fixed right-4 bottom-4 z-[70] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2"
        >
          {toasts.map((t) => (
            <Toast key={t.id} toast={t} onDismiss={dismiss} />
          ))}
        </section>
      </Portal>
    </ToastContext>
  )
}

const TONE_ICON = {
  info: Info,
  success: CircleCheck,
  warning: TriangleExclamationPoint,
  error: OctagonExclamationPoint,
} as const

const TONE_CLASS: Record<ToastTone, string> = {
  info: 'text-accent',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-danger',
}

function Toast({ toast, onDismiss: dismissById }: { toast: ToastRecord; onDismiss: (id: string) => void }) {
  const [paused, setPaused] = useState(false)
  const duration = toast.duration ?? (toast.tone === 'error' ? 7000 : 4500)
  const Icon = TONE_ICON[toast.tone]
  const { id } = toast
  const onDismiss = () => dismissById(id)

  useEffect(() => {
    if (paused || duration === 0) return
    const timer = window.setTimeout(() => dismissById(id), duration)
    return () => window.clearTimeout(timer)
  }, [paused, duration, dismissById, id])

  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="panel pointer-events-auto flex animate-toast-in items-start gap-3 p-3"
    >
      <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', TONE_CLASS[toast.tone])} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-fg">{toast.title}</p>
        {toast.description && <p className="mt-0.5 text-xs text-fg-muted">{toast.description}</p>}
      </div>
      {toast.action && (
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            toast.action?.onClick()
            onDismiss()
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" className="btn btn-ghost btn-icon btn-sm -mr-1" onClick={onDismiss} aria-label="Dismiss notification">
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  )
}
