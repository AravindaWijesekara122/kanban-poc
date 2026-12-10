import type { LucideIcon } from 'lucide-react'
import type { ComponentProps, Ref } from 'react'
import { cn } from '../lib/utils'

type ButtonProps = Omit<ComponentProps<'button'>, 'ref'>

interface IconButtonProps extends ButtonProps {
  icon: LucideIcon
  label: string
  size?: 'sm' | 'md'
  /** React 19: `ref` is a plain prop — no forwardRef wrapper needed. */
  ref?: Ref<HTMLButtonElement>
}

export function IconButton({ icon: Icon, label, size = 'md', className, ref, ...rest }: IconButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn('btn btn-ghost btn-icon', size === 'sm' && 'btn-sm', className)}
      {...rest}
    >
      <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} aria-hidden />
    </button>
  )
}
