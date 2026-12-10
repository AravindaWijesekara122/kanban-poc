import { OctagonExclamationPoint, SignalHigh, SignalLow, SignalMedium, type LucideIcon } from 'lucide-react'
import type { Priority } from '../types'

export const PRIORITY_META: Record<Priority, { label: string; icon: LucideIcon; className: string; rank: number }> = {
  urgent: { label: 'Urgent', icon: OctagonExclamationPoint, className: 'text-danger', rank: 0 },
  high: { label: 'High', icon: SignalHigh, className: 'text-warning', rank: 1 },
  medium: { label: 'Medium', icon: SignalMedium, className: 'text-fg-muted', rank: 2 },
  low: { label: 'Low', icon: SignalLow, className: 'text-fg-subtle', rank: 3 },
}
