import { useEffect, useEffectEvent } from 'react'
import { PRIORITY_META } from '../../shared/lib/priority'
import { BOT_USER } from '../../shared/data/seedData'
import { useToast } from '../../shared/hooks/useFeedback'
import type { Issue } from '../../shared/types'
import { PRIORITIES } from '../../shared/types/schemas'
import type { DataAction } from '../board/context/boardReducer'
import { useActiveBoard, useBoardData, useBoardDispatch, useUIState } from '../board/context/hooks'
import { edgeOrder } from '../board/context/selectors'
import { logActivity, type ActivityInput } from '../issues/activityLog'
import { realtimeStore } from './realtimeStore'
import { useRealtime } from './useRealtime'

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]

/**
 * Simulated teammate. Its edits go through the `EXTERNAL` action: applied locally without
 * entering this tab's undo history, broadcast to other tabs, and flagged as a remote edit.
 */
export function CollaboratorBot() {
  const { botEnabled, online } = useRealtime()
  const data = useBoardData()
  const dispatch = useBoardDispatch()
  const { columns, activeSprint } = useActiveBoard()
  const { activeBoardId, selectedIssueId } = useUIState()
  const { toast } = useToast()

  // Effect Event: always sees the latest board data, but never restarts the timer effect.
  const performEdit = useEffectEvent((preferredIssueId: string | null): string | null => {
    const candidates = Object.values(data.issues).filter(
      (i) => i.boardId === activeBoardId && !i.archived && (!activeSprint || i.sprintId === activeSprint.id),
    )
    const preferred = preferredIssueId ? data.issues[preferredIssueId] : undefined
    const issue: Issue | undefined = preferred ?? (candidates.length ? pick(candidates) : undefined)
    if (!issue) return null

    const stamp = { updatedAt: new Date().toISOString(), actorId: BOT_USER.id }
    const index = columns.findIndex((c) => c.id === issue.status)
    const next = columns[index + 1]
    const roll = Math.random()
    let action: DataAction
    let summary: string
    let activity: ActivityInput[] = []

    if (roll < 0.5 && next) {
      action = { type: 'MOVE_ISSUE', issueId: issue.id, toStatus: next.id, toOrder: edgeOrder(data.issues, next.id, 'top'), ...stamp }
      summary = `moved ${issue.id} to ${next.name}`
      activity = [{ kind: 'status', actorId: BOT_USER.id, from: issue.status, to: next.id }]
    } else if (roll < 0.75 && issue.subtasks.length > 0) {
      const subtask = pick(issue.subtasks)
      action = { type: 'TOGGLE_SUBTASK', issueId: issue.id, subtaskId: subtask.id, ...stamp }
      summary = `${subtask.done ? 'reopened' : 'completed'} “${subtask.title}” on ${issue.id}`
    } else {
      const priority = pick(PRIORITIES.filter((p) => p !== issue.priority))
      action = { type: 'UPDATE_ISSUE', issueId: issue.id, changes: { priority }, ...stamp }
      summary = `set ${issue.id} to ${PRIORITY_META[priority].label} priority`
      activity = [{ kind: 'priority', actorId: BOT_USER.id, from: issue.priority, to: priority }]
    }

    realtimeStore.setBotViewing(issue.id)
    dispatch({ type: 'EXTERNAL', action, actorId: BOT_USER.id })
    realtimeStore.markRemoteEdit([issue.id], { byId: BOT_USER.id, by: BOT_USER.name })
    logActivity(issue, activity)
    return summary
  })

  const onManualRequest = useEffectEvent(() => {
    const summary = performEdit(selectedIssueId)
    toast(summary ? { title: `${BOT_USER.name} ${summary}` } : { tone: 'warning', title: 'No issues for the bot to edit' })
  })

  useEffect(() => {
    if (!botEnabled || !online) return
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(() => {
        performEdit(null)
        schedule()
      }, 5000 + Math.random() * 6000)
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [botEnabled, online])

  useEffect(() => realtimeStore.onBotRequest(() => onManualRequest()), [])

  return null
}
