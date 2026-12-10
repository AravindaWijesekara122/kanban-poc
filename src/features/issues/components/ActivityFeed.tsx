import {
  ArchiveArrowUp,
  Archive,
  ArrowRight,
  CirclePlus,
  MessageSquare,
  Pencil,
  type LucideIcon,
} from 'lucide-react'
import { Suspense, use, useId, useOptimistic, useSyncExternalStore } from 'react'
import { Avatar } from '../../../shared/components/Avatar'
import { ErrorBoundary } from '../../../shared/components/ErrorBoundary'
import { PRIORITY_META } from '../../../shared/lib/priority'
import { ActivitySkeleton } from '../../../shared/components/Skeletons'
import { SubmitButton } from '../../../shared/components/SubmitButton'
import { BOT_USER } from '../../../shared/data/seedData'
import { useNow } from '../../../shared/hooks/useClock'
import { formatDateTime, formatRelative } from '../../../shared/lib/dates'
import { modKeyLabel } from '../../../shared/lib/utils'
import type { ActivityItem, BoardData, Issue, Priority } from '../../../shared/types'
import { PRIORITIES } from '../../../shared/types/schemas'
import { useBoardData } from '../../board/context/hooks'
import { useCommentAction } from '../actions'
import { activityResource } from '../activityResource'
import { MarkdownView } from './MarkdownView'

const KIND_ICON: Record<ActivityItem['kind'], LucideIcon> = {
  created: CirclePlus,
  comment: MessageSquare,
  status: ArrowRight,
  priority: ArrowRight,
  assignee: ArrowRight,
  sprint: ArrowRight,
  edit: Pencil,
  archived: Archive,
  restored: ArchiveArrowUp,
}

const isPriority = (v: string | undefined): v is Priority => PRIORITIES.some((p) => p === v)

function describe(item: ActivityItem, data: BoardData): string {
  const column = (id?: string) => (id ? (data.columns[id]?.name ?? id) : 'none')
  const user = (id?: string) => (id ? (data.users[id]?.name ?? id) : 'Unassigned')
  const sprint = (id?: string) => (id ? (data.sprints[id]?.name ?? id) : 'Backlog')
  const priority = (v?: string) => (isPriority(v) ? PRIORITY_META[v].label : (v ?? ''))
  switch (item.kind) {
    case 'created':
      return 'created the issue'
    case 'comment':
      return 'commented'
    case 'status':
      return `moved from ${column(item.from)} to ${column(item.to)}`
    case 'priority':
      return `changed priority from ${priority(item.from)} to ${priority(item.to)}`
    case 'assignee':
      return item.to ? `assigned to ${user(item.to)}` : 'unassigned the issue'
    case 'sprint':
      return `moved from ${sprint(item.from)} to ${sprint(item.to)}`
    case 'edit':
      return `edited ${item.body ?? 'the issue'}`
    case 'archived':
      return 'archived the issue'
    case 'restored':
      return 'restored the issue'
  }
}

function ActivityList({ issue }: { issue: Issue }) {
  const data = useBoardData()
  const now = useNow()
  const formId = useId()
  const textareaId = useId()
  const errorId = useId()
  const version = useSyncExternalStore(activityResource.subscribe, () => activityResource.version(issue.id))
  const items = use(activityResource.read(issue, version))

  // Optimistic comments show instantly; the dedupe guards against the committed copy arriving
  // (via the refreshed resource) before the action's transition settles.
  const [optimisticItems, addOptimisticComment] = useOptimistic(items, (current: ActivityItem[], comment: ActivityItem) =>
    current.some((i) => i.id === comment.id) ? current : [...current, comment],
  )
  const committedIds = new Set(items.map((i) => i.id))
  const [state, formAction] = useCommentAction(issue, addOptimisticComment)

  return (
    <div>
      <ol className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-[9px] before:w-px before:bg-line" aria-label="Activity">
        {optimisticItems.map((item) => {
          const actor = item.actorId === BOT_USER.id ? BOT_USER : data.users[item.actorId]
          const Icon = KIND_ICON[item.kind]
          const pending = !committedIds.has(item.id)
          return (
            <li key={item.id} className={pending ? 'animate-pulse-soft' : undefined}>
              <div className="relative flex items-start gap-2.5">
                {item.kind === 'comment' ? (
                  <Avatar person={actor} size="sm" className="relative z-[1] ring-2 ring-surface" />
                ) : (
                  <span className="relative z-[1] flex size-5 items-center justify-center rounded-full bg-surface-3 ring-2 ring-surface">
                    <Icon className="size-3 text-fg-muted" aria-hidden />
                  </span>
                )}
                <div className="min-w-0 flex-1 pt-px text-xs">
                  <p className="text-fg-muted">
                    <span className="font-medium text-fg">{actor?.name ?? 'Someone'}</span> {describe(item, data)}
                    <span className="text-fg-subtle"> · </span>
                    <time dateTime={item.createdAt} title={formatDateTime(item.createdAt)} className="text-fg-subtle">
                      {pending ? 'sending…' : formatRelative(item.createdAt, now)}
                    </time>
                  </p>
                  {item.kind === 'comment' && item.body && (
                    <div className="mt-1.5 rounded-lg border border-line bg-surface-2 px-3 py-2">
                      <MarkdownView source={item.body} className="text-[13px]" />
                    </div>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ol>

      <form id={formId} action={formAction} className="mt-4">
        <label htmlFor={textareaId} className="sr-only">
          Add a comment
        </label>
        <textarea
          key={state.version}
          id={textareaId}
          name="body"
          rows={3}
          defaultValue={state.draft}
          placeholder="Leave a comment… (Markdown supported)"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? errorId : undefined}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }
          }}
          className="input resize-y text-[13px]"
        />
        <div className="mt-2 flex items-center gap-2">
          {state.error ? (
            <p id={errorId} role="alert" className="field-error mt-0 flex-1">
              {state.error}
            </p>
          ) : (
            <span className="flex-1 text-[11px] text-fg-subtle">
              <kbd className="kbd">{modKeyLabel}</kbd> + <kbd className="kbd">↵</kbd> to send
            </span>
          )}
          <SubmitButton size="sm" pendingLabel="Sending…">
            Comment
          </SubmitButton>
        </div>
      </form>
    </div>
  )
}

export function ActivityFeed({ issue }: { issue: Issue }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="mb-3 text-xs font-semibold tracking-wide text-fg-muted uppercase">
        Activity
      </h3>
      <ErrorBoundary name="Activity" onReset={() => activityResource.invalidate(issue.id)} resetKeys={[issue.id]}>
        <Suspense fallback={<ActivitySkeleton />}>
          <ActivityList issue={issue} />
        </Suspense>
      </ErrorBoundary>
    </section>
  )
}
