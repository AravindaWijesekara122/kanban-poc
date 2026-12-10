import { ChartColumn, CircleCheck, Inbox, Target } from 'lucide-react'
import { startTransition } from 'react'
import { useToday } from '../../../shared/hooks/useClock'
import { diffDays, formatShortDate } from '../../../shared/lib/dates'
import { plural } from '../../../shared/lib/utils'
import type { Issue } from '../../../shared/types'
import { useActiveBoard, useUIActions } from '../../board/context/hooks'
import { doneColumnIds } from '../../board/context/selectors'

function Meter({ label, value, total, tone }: { label: string; value: number; total: number; tone: 'accent' | 'success' }) {
  const pct = total === 0 ? 0 : Math.round((value / total) * 100)
  return (
    <div className="min-w-36">
      <div className="mb-1 flex justify-between text-[11px] text-fg-muted">
        <span>{label}</span>
        <span className="tabular-nums">
          {value}/{total} · {pct}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={value}
        aria-valuetext={`${value} of ${total} (${pct}%)`}
        className="h-1.5 overflow-hidden rounded-full bg-surface-3"
      >
        <div
          className={tone === 'success' ? 'h-full rounded-full bg-success transition-[width] duration-500' : 'h-full rounded-full bg-accent-strong transition-[width] duration-500'}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

/** Live sprint metrics (FR-4.4) computed from the optimistic, unfiltered sprint scope. */
export function SprintHeader({ scoped }: { scoped: Issue[] }) {
  const { board, columns, activeSprint } = useActiveBoard()
  const { openModal, setMode } = useUIActions()
  const today = useToday()

  if (!activeSprint) {
    return (
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2.5 text-[13px]">
        <Target className="size-4 text-fg-subtle" aria-hidden />
        <span className="text-fg-muted">
          No active sprint on {board.name} — showing all {plural(scoped.length, 'issue')}.
        </span>
        <button type="button" className="btn btn-sm ml-auto" onClick={() => startTransition(() => setMode('backlog'))}>
          <Inbox className="size-3.5" aria-hidden />
          Plan a sprint
        </button>
      </div>
    )
  }

  const done = doneColumnIds(columns)
  const doneIssues = scoped.filter((i) => done.has(i.status))
  const totalPoints = scoped.reduce((s, i) => s + (i.storyPoints ?? 0), 0)
  const donePoints = doneIssues.reduce((s, i) => s + (i.storyPoints ?? 0), 0)
  const daysLeft = diffDays(today, activeSprint.endDate)

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-surface px-4 py-2.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[13px]">
          <Target className="size-4 text-accent" aria-hidden />
          <span className="font-semibold">{activeSprint.name}</span>
          <span className="text-fg-subtle">
            {formatShortDate(activeSprint.startDate)} – {formatShortDate(activeSprint.endDate)}
          </span>
          <span
            className={
              daysLeft < 0
                ? 'rounded bg-danger-soft px-1.5 text-[11px] font-medium text-danger'
                : 'rounded bg-surface-2 px-1.5 text-[11px] font-medium text-fg-muted'
            }
          >
            {daysLeft < 0 ? `${plural(-daysLeft, 'day')} over` : `${plural(daysLeft, 'day')} left`}
          </span>
        </div>
        {activeSprint.goal && <p className="mt-0.5 max-w-xl truncate text-xs text-fg-muted">{activeSprint.goal}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-5" aria-live="polite">
        <Meter label="Issues done" value={doneIssues.length} total={scoped.length} tone="accent" />
        <Meter label="Points burned" value={donePoints} total={totalPoints} tone="success" />
      </div>
      <div className="ml-auto flex gap-1.5">
        <button type="button" className="btn btn-sm" onClick={() => openModal({ type: 'analytics', sprintId: activeSprint.id })}>
          <ChartColumn className="size-3.5" aria-hidden />
          Analytics
        </button>
        <button type="button" className="btn btn-sm" onClick={() => openModal({ type: 'complete-sprint', sprintId: activeSprint.id })}>
          <CircleCheck className="size-3.5" aria-hidden />
          Complete sprint
        </button>
      </div>
    </div>
  )
}
