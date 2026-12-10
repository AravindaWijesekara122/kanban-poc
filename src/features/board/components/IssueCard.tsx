import { CalendarDays, LoaderCircle, SquareCheck } from 'lucide-react'
import { Avatar } from '../../../shared/components/Avatar'
import { PriorityIcon } from '../../../shared/components/PriorityIcon'
import { dueState, formatShortDate } from '../../../shared/lib/dates'
import { cn } from '../../../shared/lib/utils'
import type { Issue, Label, PresenceUser, User } from '../../../shared/types'

export interface CardRenderContext {
  users: Record<string, User>
  labels: Record<string, Label>
  viewers: Record<string, PresenceUser[]>
  pendingIds: ReadonlySet<string>
  doneColumns: ReadonlySet<string>
  today: string
}

interface IssueCardProps {
  issue: Issue
  ctx: CardRenderContext
  /** Rendered inside the DragOverlay. */
  overlay?: boolean
  /** The in-column drop placeholder while this card is being dragged. */
  placeholder?: boolean
}

const DUE_CLASS = {
  overdue: 'border-danger/30 bg-danger-soft text-danger',
  soon: 'border-warning/30 bg-warning-soft text-warning',
  later: 'border-line text-fg-muted',
  none: 'border-line text-fg-muted',
} as const

export function IssueCard({ issue, ctx, overlay = false, placeholder = false }: IssueCardProps) {
  const done = ctx.doneColumns.has(issue.status)
  const due = dueState(issue.dueDate, ctx.today, done)
  const assignee = issue.assignee ? ctx.users[issue.assignee] : undefined
  const viewers = ctx.viewers[issue.id] ?? []
  const pending = ctx.pendingIds.has(issue.id)
  const doneSubtasks = issue.subtasks.filter((s) => s.done).length

  if (placeholder) {
    return (
      <div aria-hidden className="rounded-md border-2 border-dashed border-accent/40 bg-accent-soft/50 p-2.5">
        <div className="invisible">
          <p className="text-[11px]">&nbsp;</p>
          <p className="mt-1 line-clamp-2 text-[13px] leading-snug">{issue.title}</p>
          <div className="mt-2 h-5" />
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'group rounded-md border bg-surface p-2.5 transition-[border-color,box-shadow,opacity]',
        overlay
          ? 'rotate-[1.5deg] cursor-grabbing border-accent/50 shadow-xl shadow-black/15 ring-1 ring-accent/30'
          : 'border-line shadow-[0_1px_0_rgb(0_0_0/0.03)] hover:border-line-strong',
        pending && 'opacity-75',
      )}
      style={viewers.length > 0 && !overlay ? { boxShadow: `0 0 0 1.5px ${viewers[0].color}` } : undefined}
    >
      <div className="flex items-center gap-1.5 text-[11px] text-fg-subtle">
        <PriorityIcon priority={issue.priority} />
        <span className="font-mono tracking-tight">{issue.id}</span>
        {viewers.length > 0 && (
          <span className="flex -space-x-1" title={`Viewing: ${viewers.map((v) => v.name).join(', ')}`}>
            {viewers.slice(0, 3).map((v) => (
              <Avatar key={v.tabId} person={v} size="xs" decorative className="ring-1 ring-surface" />
            ))}
            <span className="sr-only">Being viewed by {viewers.map((v) => v.name).join(', ')}</span>
          </span>
        )}
        <span className="flex-1" />
        {pending && <LoaderCircle className="size-3 animate-spin text-accent" aria-label="Saving" />}
        <Avatar person={assignee} size="sm" />
      </div>

      <p className={cn('mt-1 line-clamp-2 text-[13px] leading-snug text-fg', done && 'text-fg-muted')}>{issue.title}</p>

      {(issue.labels.length > 0 || issue.subtasks.length > 0 || issue.storyPoints !== null || issue.dueDate) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {issue.labels.map((id) => {
            const label = ctx.labels[id]
            if (!label) return null
            return (
              <span key={id} className="inline-flex h-5 items-center gap-1 rounded-full border border-line px-1.5 text-[11px] text-fg-muted">
                <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                {label.name}
              </span>
            )
          })}
          {issue.subtasks.length > 0 && (
            <span
              className={cn(
                'inline-flex h-5 items-center gap-1 rounded border border-line px-1.5 text-[11px] tabular-nums',
                doneSubtasks === issue.subtasks.length ? 'text-success' : 'text-fg-muted',
              )}
              aria-label={`${doneSubtasks} of ${issue.subtasks.length} subtasks done`}
            >
              <SquareCheck className="size-3" aria-hidden />
              {doneSubtasks}/{issue.subtasks.length}
            </span>
          )}
          {issue.dueDate && (
            <span
              className={cn('inline-flex h-5 items-center gap-1 rounded border px-1.5 text-[11px]', DUE_CLASS[due])}
              aria-label={`Due ${formatShortDate(issue.dueDate)}${due === 'overdue' ? ', overdue' : due === 'soon' ? ', due soon' : ''}`}
            >
              <CalendarDays className="size-3" aria-hidden />
              {formatShortDate(issue.dueDate)}
            </span>
          )}
          {issue.storyPoints !== null && (
            <span
              className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded bg-surface-2 px-1 text-[11px] font-medium text-fg-muted tabular-nums"
              aria-label={`${issue.storyPoints} story points`}
            >
              {issue.storyPoints}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
