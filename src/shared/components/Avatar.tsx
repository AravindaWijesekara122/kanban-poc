import { Bot, UserRound } from 'lucide-react'
import { cn } from '../lib/utils'

interface AvatarPerson {
  name: string
  initials: string
  color: string
  isBot?: boolean
}

const SIZES = {
  xs: 'size-4 text-[8px]',
  sm: 'size-5 text-[9px]',
  md: 'size-6 text-[10px]',
  lg: 'size-8 text-xs',
} as const

interface AvatarProps {
  person: AvatarPerson | null | undefined
  size?: keyof typeof SIZES
  className?: string
  /** Render a decorative avatar (name is announced elsewhere). */
  decorative?: boolean
}

export function Avatar({ person, size = 'md', className, decorative = false }: AvatarProps) {
  const a11y = decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': person?.name ?? 'Unassigned' }
  if (!person) {
    return (
      <span
        {...a11y}
        title="Unassigned"
        className={cn('inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong text-fg-subtle', SIZES[size], className)}
      >
        <UserRound className="size-[60%]" aria-hidden />
      </span>
    )
  }
  return (
    <span
      {...a11y}
      title={person.name}
      style={{ backgroundColor: person.color }}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none', SIZES[size], className)}
    >
      {person.isBot ? <Bot className="size-[62%]" aria-hidden /> : person.initials}
    </span>
  )
}
