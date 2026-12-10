import { Archive, ArchiveArrowUp, Link, LoaderCircle, Trash, X } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useState, type ReactNode } from 'react'
import { Avatar } from '../../../shared/components/Avatar'
import { CrashProbe } from '../../../shared/components/CrashProbe'
import { IconButton } from '../../../shared/components/IconButton'
import { PriorityIcon } from '../../../shared/components/PriorityIcon'
import { PRIORITY_META } from '../../../shared/lib/priority'
import { BOT_USER } from '../../../shared/data/seedData'
import { useNow, useToday } from '../../../shared/hooks/useClock'
import { useConfirm, useToast } from '../../../shared/hooks/useFeedback'
import { dueState, formatDateTime, formatRelative } from '../../../shared/lib/dates'
import { cn, toggleInArray } from '../../../shared/lib/utils'
import type { Issue } from '../../../shared/types'
import { PRIORITIES } from '../../../shared/types/schemas'
import { useBoardData, useOptimisticIssues } from '../../board/context/hooks'
import { boardColumns, boardSprints, edgeOrder } from '../../board/context/selectors'
import { realtimeStore } from '../../collaboration/realtimeStore'
import { useRealtimeSelector } from '../../collaboration/useRealtime'
import { useIssueActions, type IssueActions } from '../actions'
import { ActivityFeed } from './ActivityFeed'
import { EditableDescription } from './EditableDescription'
import { EditableTitle } from './EditableTitle'
import { SubtaskList } from './SubtaskList'

const FLASH_MS = 8000

interface IssueDetailDrawerProps {
  issueId: string
  onClose: () => void
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="field-label">
          {label}
        </label>
      ) : (
        <p className="field-label">{label}</p>
      )}
      {children}
    </div>
  )
}

function RemoteEditIndicator({ issueId }: { issueId: string }) {
  const edit = useRealtimeSelector((s) => s.remoteEdits[issueId])
  const now = useNow()
  const [flashUntil, setFlashUntil] = useState(0)

  // Effect Event: reads the latest issueId without re-subscribing whenever it changes.
  const onRemoteEdit = useEffectEvent((ids: readonly string[], at: number) => {
    if (ids.includes(issueId)) setFlashUntil(at + FLASH_MS)
  })
  useEffect(() => realtimeStore.onRemoteEdit((ids, e) => onRemoteEdit(ids, e.at)), [])

  useEffect(() => {
    if (!flashUntil) return
    const timer = window.setTimeout(() => setFlashUntil(0), Math.max(0, flashUntil - Date.now()))
    return () => window.clearTimeout(timer)
  }, [flashUntil])

  if (!edit) return null
  const flashing = flashUntil > 0
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] transition-colors',
        flashing ? 'animate-pulse-soft bg-accent-soft text-accent' : 'bg-surface-2 text-fg-muted',
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      Edited by {edit.by} · {formatRelative(new Date(edit.at).toISOString(), Math.max(now, edit.at))}
    </span>
  )
}

function DrawerHeader({ issue, actions, onClose }: { issue: Issue; actions: IssueActions; onClose: () => void }) {
  const { pendingIds } = useOptimisticIssues()
  const confirm = useConfirm()
  const { toast } = useToast()
  const peers = useRealtimeSelector((s) => s.peers)
  const viewers = peers.filter((p) => p.viewingIssueId === issue.id)
  const pending = pendingIds.has(issue.id)

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-5">
      <span className="font-mono text-xs font-medium text-fg-muted">{issue.id}</span>
      {issue.archived && <span className="chip">Archived</span>}
      <span aria-live="polite" className="inline-flex items-center gap-1 text-[11px] text-fg-subtle">
        {pending && (
          <>
            <LoaderCircle className="size-3 animate-spin" aria-hidden />
            Saving…
          </>
        )}
      </span>
      <RemoteEditIndicator issueId={issue.id} />
      <div className="flex-1" />
      {viewers.length > 0 && (
        <div className="mr-1 flex -space-x-1" aria-label={`Also viewing: ${viewers.map((v) => v.name).join(', ')}`} role="group">
          {viewers.slice(0, 4).map((v) => (
            <Avatar key={v.tabId} person={v} size="sm" className="ring-2 ring-surface" />
          ))}
        </div>
      )}
      <IconButton
        label="Copy link"
        icon={Link}
        onClick={() => {
          void navigator.clipboard?.writeText(`${location.origin}${location.pathname}#${issue.id}`)
          toast({ tone: 'info', title: 'Link copied', duration: 2000 })
        }}
      />
      <IconButton
        label={issue.archived ? 'Restore issue' : 'Archive issue'}
        icon={issue.archived ? ArchiveArrowUp : Archive}
        onClick={() => actions.setArchived(issue, !issue.archived)}
      />
      <IconButton
        label="Delete issue"
        icon={Trash}
        className="hover:text-danger"
        onClick={async () => {
          const ok = await confirm({
            title: `Delete ${issue.id}?`,
            message: `“${issue.title}” will be removed for everyone. You can undo right after.`,
            confirmLabel: 'Delete issue',
            tone: 'danger',
          })
          if (ok) {
            actions.deleteIssue(issue)
            onClose()
          }
        }}
      />
      <IconButton label="Close (Esc)" icon={X} onClick={onClose} />
    </header>
  )
}

function IssueFields({ issue, actions }: { issue: Issue; actions: IssueActions }) {
  const data = useBoardData()
  const { issues } = useOptimisticIssues()
  const today = useToday()
  const base = useId()
  const id = (name: string) => `${base}-${name}`
  const columns = boardColumns(data, issue.boardId)
  const sprints = boardSprints(data, issue.boardId).filter((s) => s.status !== 'completed' || s.id === issue.sprintId)
  const done = data.columns[issue.status]?.category === 'done'
  const due = dueState(issue.dueDate, today, done)
  const updatedBy = issue.updatedBy ? (data.users[issue.updatedBy] ?? (issue.updatedBy === BOT_USER.id ? BOT_USER : null)) : null
  const [pointsError, setPointsError] = useState<string | null>(null)

  const savePoints = (raw: string) => {
    const value = raw.trim() === '' ? null : Number(raw)
    if (value !== null && (!Number.isInteger(value) || value < 0 || value > 100)) {
      setPointsError('Whole number between 0 and 100')
      return
    }
    setPointsError(null)
    if (value !== issue.storyPoints) actions.updateIssue(issue, { storyPoints: value })
  }

  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-3">
      <Field label="Status" htmlFor={id('status')}>
        <select
          id={id('status')}
          value={issue.status}
          onChange={(e) => {
            const status = e.currentTarget.value
            actions.moveIssue(issue, status, edgeOrder(issues, status, 'top', issue.id))
          }}
          className="input"
        >
          {columns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Priority" htmlFor={id('priority')}>
        <div className="relative">
          <PriorityIcon priority={issue.priority} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2" />
          <select
            id={id('priority')}
            value={issue.priority}
            onChange={(e) => {
              const priority = PRIORITIES.find((p) => p === e.currentTarget.value)
              if (priority) actions.updateIssue(issue, { priority })
            }}
            className="input pl-8"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_META[p].label}
              </option>
            ))}
          </select>
        </div>
      </Field>
      <Field label="Assignee" htmlFor={id('assignee')}>
        <select
          id={id('assignee')}
          value={issue.assignee ?? ''}
          onChange={(e) => actions.updateIssue(issue, { assignee: e.currentTarget.value || null })}
          className="input"
        >
          <option value="">Unassigned</option>
          {Object.values(data.users)
            .filter((u) => !u.isBot)
            .map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
        </select>
      </Field>
      <Field label="Sprint" htmlFor={id('sprint')}>
        <select
          id={id('sprint')}
          value={issue.sprintId ?? ''}
          onChange={(e) => actions.updateIssue(issue, { sprintId: e.currentTarget.value || null })}
          className="input"
        >
          <option value="">Backlog</option>
          {sprints.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
              {s.status === 'active' ? ' (active)' : s.status === 'completed' ? ' (completed)' : ''}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Story points" htmlFor={id('points')}>
        <input
          key={`${issue.storyPoints}`}
          id={id('points')}
          type="number"
          min={0}
          max={100}
          inputMode="numeric"
          defaultValue={issue.storyPoints ?? ''}
          placeholder="—"
          onBlur={(e) => savePoints(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          aria-invalid={pointsError ? true : undefined}
          aria-describedby={pointsError ? id('points-error') : undefined}
          className="input"
        />
        {pointsError && (
          <p id={id('points-error')} role="alert" className="field-error">
            {pointsError}
          </p>
        )}
      </Field>
      <Field label="Due date" htmlFor={id('due')}>
        <input
          id={id('due')}
          type="date"
          value={issue.dueDate ?? ''}
          onChange={(e) => actions.updateIssue(issue, { dueDate: e.currentTarget.value || null })}
          className={cn('input', due === 'overdue' && 'border-danger text-danger', due === 'soon' && 'border-warning')}
          aria-describedby={due === 'overdue' || due === 'soon' ? id('due-hint') : undefined}
        />
        {(due === 'overdue' || due === 'soon') && (
          <p id={id('due-hint')} className={cn('mt-1 text-[11px]', due === 'overdue' ? 'text-danger' : 'text-warning')}>
            {due === 'overdue' ? 'Overdue' : 'Due soon'}
          </p>
        )}
      </Field>
      <Field label="Labels">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Labels">
          {Object.values(data.labels).map((l) => {
            const active = issue.labels.includes(l.id)
            return (
              <button
                key={l.id}
                type="button"
                aria-pressed={active}
                onClick={() => actions.updateIssue(issue, { labels: toggleInArray(issue.labels, l.id) })}
                className={cn('chip', active ? 'border-transparent text-fg' : 'opacity-60 hover:opacity-100')}
                style={active ? { backgroundColor: `color-mix(in oklab, ${l.color} 22%, transparent)` } : undefined}
              >
                <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: l.color }} />
                {l.name}
              </button>
            )
          })}
        </div>
      </Field>
      <Field label="Updated">
        <p className="flex h-8 items-center gap-1.5 text-xs text-fg-muted" title={formatDateTime(issue.updatedAt)}>
          <Avatar person={updatedBy} size="xs" decorative />
          {updatedBy?.name ?? 'Someone'} · {formatDateTime(issue.updatedAt)}
        </p>
      </Field>
    </div>
  )
}

/** Lazy-loaded drawer body. The shell (portal, focus trap, Esc) is rendered by the parent. */
export default function IssueDetailDrawer({ issueId, onClose }: IssueDetailDrawerProps) {
  const { issues } = useOptimisticIssues()
  const actions = useIssueActions()
  const issue = issues[issueId]

  useEffect(() => {
    realtimeStore.setPresence({ viewingIssueId: issueId })
    return () => realtimeStore.setPresence({ viewingIssueId: null })
  }, [issueId])

  if (!issue) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm font-medium">{issueId} is no longer available</p>
        <p className="text-xs text-fg-muted">It may have been deleted by you or a collaborator.</p>
        <button type="button" className="btn btn-sm" onClick={onClose} data-autofocus>
          Close
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <CrashProbe zone="drawer" />
      <DrawerHeader issue={issue} actions={actions} onClose={onClose} />
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
        <EditableTitle title={issue.title} onSave={(title) => actions.updateIssue(issue, { title })} />
        <IssueFields issue={issue} actions={actions} />
        <section aria-label="Description">
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-fg-muted uppercase">Description</h3>
          <EditableDescription issue={issue} onSave={(description) => actions.updateIssue(issue, { description })} />
        </section>
        <SubtaskList issue={issue} actions={actions} />
        <ActivityFeed issue={issue} />
        <p className="text-[11px] text-fg-subtle">Created {formatDateTime(issue.createdAt)}</p>
      </div>
    </div>
  )
}
