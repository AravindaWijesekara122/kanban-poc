import { ChartColumn, ChevronDown, ChevronRight, CircleCheck, Play, Plus } from 'lucide-react'
import { useId, useMemo, useState, type MouseEvent, type ReactNode } from 'react'
import { Avatar } from '../../../shared/components/Avatar'
import { PriorityIcon } from '../../../shared/components/PriorityIcon'
import { useToast } from '../../../shared/hooks/useFeedback'
import { useVirtualList } from '../../../shared/hooks/useVirtualList'
import { formatShortDate } from '../../../shared/lib/dates'
import { cn, plural } from '../../../shared/lib/utils'
import type { Issue, Sprint } from '../../../shared/types'
import { IssueContextMenu } from '../../board/components/IssueContextMenu'
import { FilterSummary } from '../../board/components/FilterSummary'
import { useActiveBoard, useBoardData, useBoardDispatch, useOptimisticIssues, useUIActions, useUIState } from '../../board/context/hooks'
import { sortByOrder } from '../../board/context/selectors'
import { useFilteredIssues } from '../../board/hooks/useFilteredIssues'
import { useIssueActions } from '../../issues/actions'

const ROW_HEIGHT = 40
const VIRTUAL_AFTER = 40

interface RowProps {
  issue: Issue
  sprints: Sprint[]
  onMoveToSprint: (issue: Issue, sprintId: string | null) => void
  onContextMenu: (e: MouseEvent, issue: Issue) => void
}

function BacklogRow({ issue, sprints, onMoveToSprint, onContextMenu }: RowProps) {
  const { users, labels, columns } = useBoardData()
  const { pendingIds } = useOptimisticIssues()
  const { openIssue } = useUIActions()
  const selectId = useId()
  const assignee = issue.assignee ? users[issue.assignee] : undefined
  return (
    <div
      onContextMenu={(e) => onContextMenu(e, issue)}
      className={cn('flex h-10 items-center gap-3 border-b border-line px-3 text-[13px] hover:bg-surface-2', pendingIds.has(issue.id) && 'opacity-60')}
    >
      <PriorityIcon priority={issue.priority} />
      <span className="w-16 shrink-0 font-mono text-xs text-fg-subtle">{issue.id}</span>
      <button type="button" onClick={() => openIssue(issue.id)} className="min-w-0 flex-1 truncate text-left hover:text-accent">
        {issue.title}
      </button>
      <span className="hidden gap-1 lg:flex">
        {issue.labels.slice(0, 2).map((id) =>
          labels[id] ? (
            <span key={id} className="inline-flex h-5 items-center gap-1 rounded-full border border-line px-1.5 text-[11px] text-fg-muted">
              <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: labels[id].color }} />
              {labels[id].name}
            </span>
          ) : null,
        )}
      </span>
      <span className="hidden w-24 truncate text-xs text-fg-muted md:block">{columns[issue.status]?.name}</span>
      <Avatar person={assignee} size="sm" />
      <span className="w-6 text-right text-xs text-fg-muted tabular-nums">{issue.storyPoints ?? '–'}</span>
      <label htmlFor={selectId} className="sr-only">
        Move {issue.id} to sprint
      </label>
      <select
        id={selectId}
        value={issue.sprintId ?? ''}
        onChange={(e) => onMoveToSprint(issue, e.currentTarget.value || null)}
        className="input h-7 w-32 shrink-0 px-1.5 text-xs"
      >
        <option value="">Backlog</option>
        {sprints.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
            {s.status === 'active' ? ' (active)' : ''}
          </option>
        ))}
      </select>
    </div>
  )
}

function IssueRows({ issues, rowProps }: { issues: Issue[]; rowProps: Omit<RowProps, 'issue'> }) {
  const keys = useMemo(() => issues.map((i) => i.id), [issues])
  const virtualized = issues.length > VIRTUAL_AFTER
  const { scrollRef, items, totalSize } = useVirtualList({ keys, estimateSize: ROW_HEIGHT, overscan: 8, enabled: virtualized })

  if (issues.length === 0) {
    return <p className="px-3 py-4 text-center text-xs text-fg-subtle">No issues here. Move issues in with the sprint selector.</p>
  }
  if (!virtualized) {
    return (
      <div>
        {issues.map((issue) => (
          <BacklogRow key={issue.id} issue={issue} {...rowProps} />
        ))}
      </div>
    )
  }
  return (
    <div ref={scrollRef} className="max-h-[480px] overflow-y-auto">
      <div className="relative" style={{ height: totalSize }}>
        {items.map((item) => (
          <div key={item.key} className="absolute inset-x-0" style={{ top: item.start }}>
            <BacklogRow issue={issues[item.index]} {...rowProps} />
          </div>
        ))}
      </div>
    </div>
  )
}

interface SectionProps {
  title: string
  subtitle?: string
  badge?: { label: string; tone: 'accent' | 'muted' }
  issues: Issue[]
  rowProps: Omit<RowProps, 'issue'>
  actions?: ReactNode
  defaultOpen?: boolean
}

function Section({ title, subtitle, badge, issues, rowProps, actions, defaultOpen = true }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  const bodyId = useId()
  const points = issues.reduce((s, i) => s + (i.storyPoints ?? 0), 0)
  return (
    <section className="overflow-hidden rounded-lg border border-line bg-surface">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-surface-2/60 px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={bodyId}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold"
        >
          {open ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
          {title}
        </button>
        {badge && (
          <span
            className={cn(
              'rounded px-1.5 text-[11px] font-medium',
              badge.tone === 'accent' ? 'bg-accent-soft text-accent' : 'bg-surface-3 text-fg-muted',
            )}
          >
            {badge.label}
          </span>
        )}
        <span className="text-xs text-fg-subtle">
          {plural(issues.length, 'issue')} · {points} pts
        </span>
        {subtitle && <span className="hidden truncate text-xs text-fg-muted md:inline">{subtitle}</span>}
        <div className="ml-auto flex gap-1.5">{actions}</div>
      </header>
      {open && (
        <div id={bodyId}>
          <IssueRows issues={issues} rowProps={rowProps} />
        </div>
      )}
    </section>
  )
}

/** Backlog planning view (FR-4.1 – FR-4.3): sprints, the unscheduled backlog, and sprint lifecycle actions. */
export function BacklogView() {
  const { board, sprints, activeSprint } = useActiveBoard()
  const { issues } = useOptimisticIssues()
  const dispatch = useBoardDispatch()
  const { openModal } = useUIActions()
  const { activeBoardId } = useUIState()
  const actions = useIssueActions()
  const { toast } = useToast()
  const [menu, setMenu] = useState<{ issueId: string; x: number; y: number } | null>(null)

  const boardIssues = useMemo(
    () => Object.values(issues).filter((i) => i.boardId === activeBoardId && !i.archived),
    [issues, activeBoardId],
  )
  const { issues: filtered } = useFilteredIssues(boardIssues)
  const openSprints = sprints.filter((s) => s.status !== 'completed')
  const completed = sprints.filter((s) => s.status === 'completed')

  const bySprint = useMemo(() => {
    const out: Record<string, Issue[]> = { backlog: [] }
    for (const issue of filtered) (out[issue.sprintId ?? 'backlog'] ??= []).push(issue)
    for (const key in out) out[key].sort(sortByOrder)
    return out
  }, [filtered])

  const rowProps: Omit<RowProps, 'issue'> = {
    sprints: openSprints,
    onMoveToSprint: (issue, sprintId) => actions.updateIssue(issue, { sprintId }),
    onContextMenu: (e, issue) => {
      e.preventDefault()
      setMenu({ issueId: issue.id, x: e.clientX, y: e.clientY })
    },
  }

  const startSprint = (sprint: Sprint) => {
    dispatch({ type: 'START_SPRINT', sprintId: sprint.id })
    toast({ tone: 'success', title: `${sprint.name} started`, action: { label: 'Undo', onClick: () => dispatch({ type: 'UNDO' }) } })
  }

  const menuIssue = menu ? issues[menu.issueId] : undefined

  return (
    <div className="flex h-full flex-col">
      <FilterSummary shown={filtered.length} total={boardIssues.length} />
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold">Backlog planning</h2>
            <p className="text-xs text-fg-muted">Schedule work into sprints for {board.name}. Right-click a row for more actions.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => openModal({ type: 'create-sprint' })}>
            <Plus className="size-3.5" aria-hidden />
            Create sprint
          </button>
        </div>

        {openSprints.map((sprint) => (
          <Section
            key={sprint.id}
            title={sprint.name}
            subtitle={`${formatShortDate(sprint.startDate)} – ${formatShortDate(sprint.endDate)}${sprint.goal ? ` · ${sprint.goal}` : ''}`}
            badge={sprint.status === 'active' ? { label: 'Active', tone: 'accent' } : { label: 'Planned', tone: 'muted' }}
            issues={bySprint[sprint.id] ?? []}
            rowProps={rowProps}
            actions={
              sprint.status === 'active' ? (
                <>
                  <button type="button" className="btn btn-sm" onClick={() => openModal({ type: 'analytics', sprintId: sprint.id })}>
                    <ChartColumn className="size-3.5" aria-hidden />
                    Analytics
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => openModal({ type: 'complete-sprint', sprintId: sprint.id })}>
                    <CircleCheck className="size-3.5" aria-hidden />
                    Complete
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={activeSprint !== null}
                  title={activeSprint ? `Complete ${activeSprint.name} first` : undefined}
                  onClick={() => startSprint(sprint)}
                >
                  <Play className="size-3.5" aria-hidden />
                  Start sprint
                </button>
              )
            }
          />
        ))}

        <Section title="Backlog" badge={{ label: 'Unscheduled', tone: 'muted' }} issues={bySprint.backlog ?? []} rowProps={rowProps} />

        {completed.length > 0 && (
          <p className="pt-2 text-xs text-fg-subtle">
            Completed: {completed.map((s) => s.name).join(', ')}
          </p>
        )}
      </div>
      {menu && menuIssue && <IssueContextMenu issue={menuIssue} at={menu} onClose={() => setMenu(null)} />}
    </div>
  )
}
