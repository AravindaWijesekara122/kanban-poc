import { startTransition, useActionState, useId } from 'react'
import { api } from '../../../shared/api/mockApi'
import { Modal, ModalBody, ModalFooter } from '../../../shared/components/Modal'
import { SubmitButton } from '../../../shared/components/SubmitButton'
import { useToast } from '../../../shared/hooks/useFeedback'
import { errorMessage, plural } from '../../../shared/lib/utils'
import { useBoardData, useBoardDispatch } from '../../board/context/hooks'
import { boardSprints, doneColumnIds, boardColumns } from '../../board/context/selectors'
import { useSelf } from '../../collaboration/useRealtime'

interface CompleteSprintModalProps {
  sprintId: string
  onClose: () => void
}

export function CompleteSprintModal({ sprintId, onClose }: CompleteSprintModalProps) {
  const data = useBoardData()
  const dispatch = useBoardDispatch()
  const self = useSelf()
  const { toast } = useToast()
  const errorId = useId()
  const sprint = data.sprints[sprintId]

  const [state, formAction] = useActionState(
    async (_prev: { error: string | null }, formData: FormData) => {
      const target = String(formData.get('target') ?? 'backlog')
      const moveIncompleteTo = target === 'backlog' ? null : target
      try {
        await api.batch('Complete sprint')
      } catch (error) {
        return { error: errorMessage(error) }
      }
      const now = new Date().toISOString()
      startTransition(() =>
        dispatch({ type: 'COMPLETE_SPRINT', sprintId, moveIncompleteTo, completedAt: now, updatedAt: now, actorId: self.userId }),
      )
      const destination = moveIncompleteTo ? data.sprints[moveIncompleteTo]?.name : 'the backlog'
      toast({
        tone: 'success',
        title: `${sprint?.name ?? 'Sprint'} completed`,
        description: `Incomplete issues moved to ${destination}.`,
        action: { label: 'Undo', onClick: () => dispatch({ type: 'UNDO' }) },
      })
      onClose()
      return { error: null }
    },
    { error: null },
  )

  if (!sprint) return null

  const columns = boardColumns(data, sprint.boardId)
  const done = doneColumnIds(columns)
  const issues = Object.values(data.issues).filter((i) => i.sprintId === sprint.id && !i.archived)
  const completed = issues.filter((i) => done.has(i.status))
  const incomplete = issues.length - completed.length
  const planned = boardSprints(data, sprint.boardId).filter((s) => s.status === 'planned')

  return (
    <Modal title={`Complete ${sprint.name}`} description={sprint.goal || undefined} onClose={onClose}>
      <form action={formAction}>
        <ModalBody className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-md border border-line p-3">
              <p className="text-2xl font-semibold text-success tabular-nums">{completed.length}</p>
              <p className="text-xs text-fg-muted">
                completed · {completed.reduce((s, i) => s + (i.storyPoints ?? 0), 0)} pts
              </p>
            </div>
            <div className="rounded-md border border-line p-3">
              <p className="text-2xl font-semibold tabular-nums">{incomplete}</p>
              <p className="text-xs text-fg-muted">incomplete</p>
            </div>
          </div>
          {incomplete > 0 ? (
            <fieldset className="space-y-1.5">
              <legend className="field-label">Move {plural(incomplete, 'incomplete issue')} to</legend>
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-line px-3 py-2 text-[13px] has-checked:border-accent has-checked:bg-accent-soft">
                <input type="radio" name="target" value="backlog" defaultChecked className="accent-[var(--accent-strong)]" />
                Backlog
              </label>
              {planned.map((s) => (
                <label
                  key={s.id}
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-line px-3 py-2 text-[13px] has-checked:border-accent has-checked:bg-accent-soft"
                >
                  <input type="radio" name="target" value={s.id} className="accent-[var(--accent-strong)]" />
                  {s.name}
                  <span className="text-xs text-fg-subtle">(next sprint)</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="text-[13px] text-fg-muted">Every issue in this sprint is done. 🎉</p>
          )}
          {state.error && (
            <p id={errorId} role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-xs text-danger">
              {state.error}
            </p>
          )}
        </ModalBody>
        <ModalFooter>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <SubmitButton pendingLabel="Completing…">Complete sprint</SubmitButton>
        </ModalFooter>
      </form>
    </Modal>
  )
}
