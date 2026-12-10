import { PRIORITY_META } from '../lib/priority'
import { cn } from '../lib/utils'
import type { Priority } from '../types'

export function PriorityIcon({ priority, className }: { priority: Priority; className?: string }) {
  const meta = PRIORITY_META[priority]
  const Icon = meta.icon
  return <Icon role="img" aria-label={`${meta.label} priority`} className={cn('size-3.5 shrink-0', meta.className, className)} />
}
