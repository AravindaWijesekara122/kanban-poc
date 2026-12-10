import { useCallback, useState, type ReactNode } from 'react'
import { ConfirmContext, type ConfirmOptions } from '../context/contexts'
import { cn } from '../lib/utils'
import { Modal, ModalBody, ModalFooter } from './Modal'

interface Pending extends ConfirmOptions {
  resolve: (ok: boolean) => void
}

/** Promise-based confirmation dialog: `if (await confirm({...})) doDangerousThing()`. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null)

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })),
    [],
  )

  const settle = (ok: boolean) => {
    pending?.resolve(ok)
    setPending(null)
  }

  return (
    <ConfirmContext value={confirm}>
      {children}
      {pending && (
        <Modal title={pending.title} onClose={() => settle(false)} size="sm">
          <ModalBody>
            <p className="text-[13px] leading-relaxed text-fg-muted">{pending.message}</p>
          </ModalBody>
          <ModalFooter>
            <button type="button" className="btn" onClick={() => settle(false)} data-autofocus>
              Cancel
            </button>
            <button
              type="button"
              className={cn('btn', pending.tone === 'danger' ? 'btn-danger' : 'btn-primary')}
              onClick={() => settle(true)}
            >
              {pending.confirmLabel ?? 'Confirm'}
            </button>
          </ModalFooter>
        </Modal>
      )}
    </ConfirmContext>
  )
}
