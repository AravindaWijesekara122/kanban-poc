import { LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { cn } from '../lib/utils'

interface SubmitButtonProps {
  children: ReactNode
  pendingLabel?: ReactNode
  className?: string
  variant?: 'primary' | 'default'
  size?: 'sm' | 'md'
}

/** Reads the parent <form>'s pending state via `useFormStatus` — no props drilling needed. */
export function SubmitButton({ children, pendingLabel, className, variant = 'primary', size = 'md' }: SubmitButtonProps) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={cn('btn', variant === 'primary' && 'btn-primary', size === 'sm' && 'btn-sm', className)}
    >
      {pending && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />}
      {pending ? (pendingLabel ?? children) : children}
    </button>
  )
}
