import { activityDb } from '../../shared/api/activityDb'
import { uid } from '../../shared/lib/utils'
import type { ActivityItem, Issue, IssueChanges } from '../../shared/types'
import { realtimeStore } from '../collaboration/realtimeStore'
import { activityResource } from './activityResource'

export type ActivityInput = Omit<ActivityItem, 'id' | 'issueId' | 'createdAt'>

/** Append history entries for an issue, refresh any open feed, and notify other tabs. */
export function logActivity(issue: Issue, entries: readonly ActivityInput[]): void {
  if (entries.length === 0) return
  const createdAt = new Date().toISOString()
  activityDb.append(
    issue,
    entries.map((e) => ({ ...e, id: uid('a-'), issueId: issue.id, createdAt })),
  )
  activityResource.refreshLocal(issue.id)
  realtimeStore.publishActivity(issue.id)
}

const EDIT_FIELDS = ['title', 'description', 'labels', 'storyPoints', 'dueDate', 'subtasks'] as const

export function changesToActivity(issue: Issue, changes: IssueChanges, actorId: string): ActivityInput[] {
  const out: ActivityInput[] = []
  if (changes.status !== undefined && changes.status !== issue.status) {
    out.push({ kind: 'status', actorId, from: issue.status, to: changes.status })
  }
  if (changes.priority !== undefined && changes.priority !== issue.priority) {
    out.push({ kind: 'priority', actorId, from: issue.priority, to: changes.priority })
  }
  if (changes.assignee !== undefined && changes.assignee !== issue.assignee) {
    out.push({ kind: 'assignee', actorId, from: issue.assignee ?? '', to: changes.assignee ?? '' })
  }
  if (changes.sprintId !== undefined && changes.sprintId !== issue.sprintId) {
    out.push({ kind: 'sprint', actorId, from: issue.sprintId ?? '', to: changes.sprintId ?? '' })
  }
  const edited = EDIT_FIELDS.filter(
    (field) => changes[field] !== undefined && JSON.stringify(changes[field]) !== JSON.stringify(issue[field]),
  )
  if (edited.length > 0) out.push({ kind: 'edit', actorId, body: edited.join(', ') })
  return out
}
