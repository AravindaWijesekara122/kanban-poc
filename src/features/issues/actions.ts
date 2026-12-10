import { startTransition, useActionState } from 'react'
import { api } from '../../shared/api/mockApi'
import { useAnnouncer, useToast } from '../../shared/hooks/useFeedback'
import { errorMessage, uid } from '../../shared/lib/utils'
import type { ActivityItem, Board, Issue, IssueChanges } from '../../shared/types'
import {
  commentFormSchema,
  createIssueFormSchema,
  quickAddSchema,
  subtaskSchema,
  toFieldErrors,
  type FieldErrors,
} from '../../shared/types/schemas'
import type { DataAction } from '../board/context/boardReducer'
import { useBoardData, useBoardDispatch, useOptimisticIssues, useUIActions } from '../board/context/hooks'
import type { OptimisticUpdate } from '../board/context/optimistic'
import { edgeOrder } from '../board/context/selectors'
import { realtimeStore } from '../collaboration/realtimeStore'
import { useSelf } from '../collaboration/useRealtime'
import { activityResource } from './activityResource'
import { changesToActivity, logActivity } from './activityLog'

interface MutationSpec {
  optimistic: OptimisticUpdate[]
  request: () => Promise<unknown>
  commit: DataAction
  /** Toast title when the simulated server rejects the change. */
  failure: string
  onSuccess?: () => void
}

/**
 * Issue keys are handed out client-side; remember the last one per board so rapid
 * successive creates (before the first commit lands) never collide.
 */
const reservedNumbers = new Map<string, number>()
function reserveIssueKey(board: Board): string {
  const n = Math.max(board.nextIssueNumber, (reservedNumbers.get(board.id) ?? 0) + 1)
  reservedNumbers.set(board.id, n)
  return `${board.key}-${n}`
}

function useMutationRunner() {
  const dispatch = useBoardDispatch()
  const { addOptimistic } = useOptimisticIssues()
  const { toast } = useToast()
  const announce = useAnnouncer()

  /** Use inside an existing transition/action (e.g. a form action). Resolves to success. */
  async function execute({ optimistic, request, commit, failure, onSuccess }: MutationSpec): Promise<boolean> {
    optimistic.forEach(addOptimistic)
    try {
      await request()
      startTransition(() => dispatch(commit))
      onSuccess?.()
      return true
    } catch (error) {
      // Nothing to undo by hand: the optimistic overlay is discarded when the transition ends.
      toast({ tone: 'error', title: failure, description: `${errorMessage(error)}. Your change was rolled back.` })
      announce(`${failure}. The change was rolled back.`, 'assertive')
      return false
    }
  }

  /** Fire-and-forget from event handlers: wraps `execute` in an async transition. */
  function run(spec: MutationSpec) {
    startTransition(async () => {
      await execute(spec)
    })
  }

  return { execute, run, dispatch, toast }
}

export function useIssueActions() {
  const data = useBoardData()
  const self = useSelf()
  const { openIssue } = useUIActions()
  const { execute, run, dispatch, toast } = useMutationRunner()
  const stamp = () => ({ updatedAt: new Date().toISOString(), actorId: self.userId })
  const undo = { label: 'Undo', onClick: () => dispatch({ type: 'UNDO' }) }
  const columnName = (id: string) => data.columns[id]?.name ?? 'another column'

  return {
    moveIssue(issue: Issue, toStatus: string, toOrder: number) {
      if (issue.status === toStatus && issue.order === toOrder) return
      const statusChanged = issue.status !== toStatus
      run({
        optimistic: [{ kind: 'move', issueId: issue.id, status: toStatus, order: toOrder }],
        request: () => api.moveIssue({ issueId: issue.id, toStatus, toOrder }),
        commit: { type: 'MOVE_ISSUE', issueId: issue.id, toStatus, toOrder, ...stamp() },
        failure: `Couldn't move ${issue.id}`,
        onSuccess: () => {
          if (!statusChanged) return
          logActivity(issue, [{ kind: 'status', actorId: self.userId, from: issue.status, to: toStatus }])
          toast({ tone: 'success', title: `${issue.id} moved to ${columnName(toStatus)}`, action: undo, duration: 3500 })
        },
      })
    },

    updateIssue(issue: Issue, changes: IssueChanges) {
      const entries = changesToActivity(issue, changes, self.userId)
      const s = stamp()
      run({
        optimistic: [{ kind: 'patch', issueId: issue.id, changes: { ...changes, updatedAt: s.updatedAt } }],
        request: () => api.updateIssue(issue.id, changes),
        commit: { type: 'UPDATE_ISSUE', issueId: issue.id, changes, ...s },
        failure: `Couldn't save ${issue.id}`,
        onSuccess: () => logActivity(issue, entries),
      })
    },

    toggleSubtask(issue: Issue, subtaskId: string) {
      const subtasks = issue.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s))
      run({
        optimistic: [{ kind: 'patch', issueId: issue.id, changes: { subtasks } }],
        request: () => api.updateIssue(issue.id, { subtasks }),
        commit: { type: 'TOGGLE_SUBTASK', issueId: issue.id, subtaskId, ...stamp() },
        failure: `Couldn't update subtask on ${issue.id}`,
      })
    },

    deleteSubtask(issue: Issue, subtaskId: string) {
      const subtasks = issue.subtasks.filter((s) => s.id !== subtaskId)
      run({
        optimistic: [{ kind: 'patch', issueId: issue.id, changes: { subtasks } }],
        request: () => api.updateIssue(issue.id, { subtasks }),
        commit: { type: 'DELETE_SUBTASK', issueId: issue.id, subtaskId, ...stamp() },
        failure: `Couldn't delete subtask on ${issue.id}`,
      })
    },

    /** Awaitable variant for form actions. */
    addSubtask(issue: Issue, title: string): Promise<boolean> {
      const subtask = { id: uid(`${issue.id}-st`), title, done: false }
      const subtasks = [...issue.subtasks, subtask]
      return execute({
        optimistic: [{ kind: 'patch', issueId: issue.id, changes: { subtasks } }],
        request: () => api.updateIssue(issue.id, { subtasks }),
        commit: { type: 'ADD_SUBTASK', issueId: issue.id, subtask, ...stamp() },
        failure: `Couldn't add subtask to ${issue.id}`,
      })
    },

    setArchived(issue: Issue, archived: boolean) {
      run({
        optimistic: [{ kind: 'patch', issueId: issue.id, changes: { archived } }],
        request: () => api.updateIssue(issue.id, { archived }),
        commit: { type: 'SET_ARCHIVED', issueId: issue.id, archived, ...stamp() },
        failure: `Couldn't ${archived ? 'archive' : 'restore'} ${issue.id}`,
        onSuccess: () => {
          logActivity(issue, [{ kind: archived ? 'archived' : 'restored', actorId: self.userId }])
          toast({ tone: 'success', title: `${issue.id} ${archived ? 'archived' : 'restored'}`, action: undo })
        },
      })
    },

    deleteIssue(issue: Issue) {
      run({
        optimistic: [{ kind: 'remove', issueId: issue.id }],
        request: () => api.deleteIssue(issue.id),
        commit: { type: 'DELETE_ISSUE', issueId: issue.id },
        failure: `Couldn't delete ${issue.id}`,
        onSuccess: () => toast({ tone: 'success', title: `${issue.id} deleted`, action: undo }),
      })
    },

    createIssue(issue: Issue, { open = false }: { open?: boolean } = {}): Promise<boolean> {
      return execute({
        optimistic: [{ kind: 'create', issue }],
        request: () => api.createIssue(issue),
        commit: { type: 'CREATE_ISSUE', issue },
        failure: `Couldn't create “${issue.title}”`,
        onSuccess: () => {
          logActivity(issue, [{ kind: 'created', actorId: self.userId }])
          if (open) openIssue(issue.id)
        },
      })
    },
  }
}

export type IssueActions = ReturnType<typeof useIssueActions>

/* ------------------------------------------------------------------ */
/* Form actions                                                        */
/* ------------------------------------------------------------------ */

function newIssue(fields: Pick<Issue, 'boardId' | 'title' | 'status' | 'order'> & Partial<Issue>, id: string, actorId: string): Issue {
  const now = new Date().toISOString()
  return {
    description: '',
    priority: 'medium',
    assignee: null,
    labels: [],
    storyPoints: null,
    dueDate: null,
    subtasks: [],
    sprintId: null,
    archived: false,
    ...fields,
    id,
    createdAt: now,
    updatedAt: now,
    updatedBy: actorId,
  }
}

export interface CreateIssueFormState {
  status: 'idle' | 'error' | 'success'
  fieldErrors: FieldErrors
  formError: string | null
  /** Echo of submitted values so the form can be re-filled after a failed submit. */
  values: Record<string, string | string[]> | null
  createdId: string | null
  /** Increments on every result; used as the form `key` so defaults re-apply after a failure. */
  version: number
}

const CREATE_INITIAL: CreateIssueFormState = {
  status: 'idle',
  fieldErrors: {},
  formError: null,
  values: null,
  createdId: null,
  version: 0,
}

function snapshot(formData: FormData): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {}
  for (const key of new Set(formData.keys())) {
    const all = formData.getAll(key).map(String)
    out[key] = key === 'labels' ? all : (all[0] ?? '')
  }
  return out
}

export function useCreateIssueAction(boardId: string, onCreated: (issue: Issue) => void) {
  const data = useBoardData()
  const self = useSelf()
  const { issues } = useOptimisticIssues()
  const actions = useIssueActions()
  const { toast } = useToast()
  const { openIssue } = useUIActions()

  return useActionState(async (prev: CreateIssueFormState, formData: FormData): Promise<CreateIssueFormState> => {
    const version = prev.version + 1
    const parsed = createIssueFormSchema.safeParse({
      title: formData.get('title'),
      description: formData.get('description') ?? '',
      status: formData.get('status'),
      priority: formData.get('priority'),
      assignee: formData.get('assignee'),
      labels: formData.getAll('labels'),
      storyPoints: formData.get('storyPoints'),
      dueDate: formData.get('dueDate'),
      sprintId: formData.get('sprintId'),
    })
    if (!parsed.success) {
      return { ...CREATE_INITIAL, version, status: 'error', fieldErrors: toFieldErrors(parsed.error), values: snapshot(formData) }
    }
    const board = data.boards[boardId]
    const issue = newIssue(
      { ...parsed.data, boardId, order: edgeOrder(issues, parsed.data.status, 'top') },
      reserveIssueKey(board),
      self.userId,
    )
    const ok = await actions.createIssue(issue)
    if (!ok) {
      return {
        ...CREATE_INITIAL,
        version,
        status: 'error',
        formError: 'The server rejected the request — your input is kept, try again.',
        values: snapshot(formData),
      }
    }
    toast({ tone: 'success', title: `Created ${issue.id}`, description: issue.title, action: { label: 'Open', onClick: () => openIssue(issue.id) } })
    onCreated(issue)
    return { ...CREATE_INITIAL, version, status: 'success', createdId: issue.id }
  }, CREATE_INITIAL)
}

export interface SimpleFormState {
  error: string | null
  /** Text to restore into the input after a failure. */
  draft: string
  /** Increments on every result so inputs can be re-keyed (restoring `draft`) and refocused. */
  version: number
}

const SIMPLE_INITIAL: SimpleFormState = { error: null, draft: '', version: 0 }

export function useQuickAddAction(boardId: string, columnId: string, sprintId: string | null) {
  const data = useBoardData()
  const self = useSelf()
  const { issues } = useOptimisticIssues()
  const actions = useIssueActions()

  return useActionState(async (prev: SimpleFormState, formData: FormData): Promise<SimpleFormState> => {
    const parsed = quickAddSchema.safeParse({ title: formData.get('title') })
    if (!parsed.success) return { error: parsed.error.issues[0].message, draft: '', version: prev.version + 1 }
    const issue = newIssue(
      { boardId, title: parsed.data.title, status: columnId, sprintId, order: edgeOrder(issues, columnId, 'bottom') },
      reserveIssueKey(data.boards[boardId]),
      self.userId,
    )
    const ok = await actions.createIssue(issue)
    return ok
      ? { error: null, draft: '', version: prev.version + 1 }
      : { error: 'Could not create the issue — try again.', draft: parsed.data.title, version: prev.version + 1 }
  }, SIMPLE_INITIAL)
}

export function useAddSubtaskAction(issue: Issue) {
  const actions = useIssueActions()
  return useActionState(async (prev: SimpleFormState, formData: FormData): Promise<SimpleFormState> => {
    const parsed = subtaskSchema.shape.title.safeParse(formData.get('title'))
    if (!parsed.success) return { error: parsed.error.issues[0].message, draft: '', version: prev.version + 1 }
    const ok = await actions.addSubtask(issue, parsed.data)
    return ok
      ? { error: null, draft: '', version: prev.version + 1 }
      : { error: 'Could not add subtask.', draft: parsed.data, version: prev.version + 1 }
  }, SIMPLE_INITIAL)
}

export function useCommentAction(issue: Issue, addOptimisticComment: (item: ActivityItem) => void) {
  const self = useSelf()
  const { toast } = useToast()
  const announce = useAnnouncer()

  return useActionState(async (prev: SimpleFormState, formData: FormData): Promise<SimpleFormState> => {
    const raw = String(formData.get('body') ?? '')
    const parsed = commentFormSchema.safeParse({ body: raw })
    if (!parsed.success) return { error: parsed.error.issues[0].message, draft: raw, version: prev.version + 1 }
    const comment: ActivityItem = {
      id: uid('c-'),
      issueId: issue.id,
      kind: 'comment',
      actorId: self.userId,
      body: parsed.data.body,
      createdAt: new Date().toISOString(),
    }
    addOptimisticComment(comment)
    try {
      await api.postComment(issue, { id: comment.id, body: comment.body ?? '', authorId: self.userId })
      activityResource.refreshLocal(issue.id)
      realtimeStore.publishActivity(issue.id)
      return { error: null, draft: '', version: prev.version + 1 }
    } catch (error) {
      toast({ tone: 'error', title: "Comment wasn't posted", description: `${errorMessage(error)}. Your draft was kept.` })
      announce('Comment failed to post and was removed. Your draft was restored.', 'assertive')
      return { error: errorMessage(error), draft: raw, version: prev.version + 1 }
    }
  }, SIMPLE_INITIAL)
}
