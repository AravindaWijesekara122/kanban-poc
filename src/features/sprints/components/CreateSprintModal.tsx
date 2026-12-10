import { startTransition, useActionState, useId } from 'react'
import { api } from '../../../shared/api/mockApi'
import { Modal, ModalBody, ModalFooter } from '../../../shared/components/Modal'
import { SubmitButton } from '../../../shared/components/SubmitButton'
import { useToast } from '../../../shared/hooks/useFeedback'
import { useToday } from '../../../shared/hooks/useClock'
import { addDays } from '../../../shared/lib/dates'
import { errorMessage, uid } from '../../../shared/lib/utils'
import { sprintFormSchema, toFieldErrors, type FieldErrors } from '../../../shared/types/schemas'
import { useActiveBoard, useBoardDispatch } from '../../board/context/hooks'

interface FormState {
  fieldErrors: FieldErrors
  formError: string | null
  version: number
}

export function CreateSprintModal({ onClose }: { onClose: () => void }) {
  const { board, sprints, activeSprint } = useActiveBoard()
  const dispatch = useBoardDispatch()
  const { toast } = useToast()
  const ids = { name: useId(), goal: useId(), start: useId(), end: useId(), startNow: useId(), err: useId() }

  const today = useToday()
  const last = sprints.at(-1)
  const defaultStart = last && last.endDate > today ? last.endDate : today
  const numbers = sprints.map((s) => Number(s.name.match(/\d+/)?.[0] ?? 0))
  const prefix = last?.name.replace(/\s*\d+$/, '') || 'Sprint'
  const defaultName = `${prefix} ${Math.max(0, ...numbers) + 1}`

  const [state, formAction] = useActionState(
    async (prev: FormState, formData: FormData): Promise<FormState> => {
      const version = prev.version + 1
      const parsed = sprintFormSchema.safeParse({
        name: formData.get('name'),
        goal: formData.get('goal') ?? '',
        startDate: formData.get('startDate'),
        endDate: formData.get('endDate'),
      })
      if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error), formError: null, version }
      try {
        await api.batch('Create sprint')
      } catch (error) {
        return { fieldErrors: {}, formError: errorMessage(error), version }
      }
      const sprint = { id: uid('spr-'), boardId: board.id, ...parsed.data, status: 'planned' as const, completedAt: null }
      const startNow = formData.get('startNow') === 'on' && !activeSprint
      startTransition(() => {
        dispatch({ type: 'CREATE_SPRINT', sprint })
        if (startNow) dispatch({ type: 'START_SPRINT', sprintId: sprint.id })
      })
      toast({ tone: 'success', title: `${sprint.name} ${startNow ? 'created and started' : 'created'}` })
      onClose()
      return { fieldErrors: {}, formError: null, version }
    },
    { fieldErrors: {}, formError: null, version: 0 },
  )

  const err = state.fieldErrors

  return (
    <Modal title="Create sprint" description={`Plan the next iteration for ${board.name}`} onClose={onClose}>
      <form action={formAction} noValidate>
        <ModalBody className="space-y-4">
          {state.formError && (
            <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-xs text-danger">
              {state.formError}
            </p>
          )}
          <div>
            <label htmlFor={ids.name} className="field-label">
              Name
            </label>
            <input
              id={ids.name}
              name="name"
              defaultValue={defaultName}
              data-autofocus
              className="input"
              aria-invalid={err.name ? true : undefined}
              aria-describedby={err.name ? `${ids.name}-e` : undefined}
            />
            {err.name && (
              <p id={`${ids.name}-e`} className="field-error">
                {err.name}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={ids.start} className="field-label">
                Start date
              </label>
              <input id={ids.start} name="startDate" type="date" defaultValue={defaultStart} className="input" />
            </div>
            <div>
              <label htmlFor={ids.end} className="field-label">
                End date
              </label>
              <input
                id={ids.end}
                name="endDate"
                type="date"
                defaultValue={addDays(defaultStart, 14)}
                className="input"
                aria-invalid={err.endDate ? true : undefined}
                aria-describedby={err.endDate ? ids.err : undefined}
              />
              {err.endDate && (
                <p id={ids.err} className="field-error">
                  {err.endDate}
                </p>
              )}
            </div>
          </div>
          <div>
            <label htmlFor={ids.goal} className="field-label">
              Sprint goal
            </label>
            <textarea id={ids.goal} name="goal" rows={3} placeholder="What should this sprint achieve?" className="input resize-none" />
          </div>
          {!activeSprint && (
            <label htmlFor={ids.startNow} className="flex items-center gap-2 text-[13px] text-fg-muted">
              <input id={ids.startNow} name="startNow" type="checkbox" className="accent-[var(--accent-strong)]" />
              Start this sprint immediately
            </label>
          )}
        </ModalBody>
        <ModalFooter>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <SubmitButton pendingLabel="Creating…">Create sprint</SubmitButton>
        </ModalFooter>
      </form>
    </Modal>
  )
}
