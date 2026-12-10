import { useId } from 'react'
import { Modal, ModalBody, ModalFooter } from '../../../shared/components/Modal'
import { PRIORITY_META } from '../../../shared/lib/priority'
import { SubmitButton } from '../../../shared/components/SubmitButton'
import { modKeyLabel } from '../../../shared/lib/utils'
import { PRIORITIES } from '../../../shared/types/schemas'
import { useActiveBoard, useBoardData } from '../../board/context/hooks'
import { useCreateIssueAction } from '../actions'

interface CreateIssueModalProps {
  defaultStatus?: string
  defaultSprintId?: string | null
  onClose: () => void
}

function useFieldIds<const K extends string>(keys: readonly K[]): Record<K, { input: string; error: string }> {
  const base = useId()
  return Object.fromEntries(keys.map((k) => [k, { input: `${base}-${k}`, error: `${base}-${k}-error` }])) as Record<
    K,
    { input: string; error: string }
  >
}

const FIELDS = ['title', 'description', 'status', 'priority', 'assignee', 'sprintId', 'storyPoints', 'dueDate', 'labels'] as const

export function CreateIssueModal({ defaultStatus, defaultSprintId, onClose }: CreateIssueModalProps) {
  const { board, columns, sprints, activeSprint } = useActiveBoard()
  const { users, labels } = useBoardData()
  const [state, formAction, isPending] = useCreateIssueAction(board.id, onClose)
  const ids = useFieldIds(FIELDS)

  const values = state.values
  const errors = state.fieldErrors
  const str = (key: string, fallback = '') => {
    const v = values?.[key]
    return typeof v === 'string' ? v : fallback
  }
  const describedBy = (key: (typeof FIELDS)[number]) => (errors[key] ? ids[key].error : undefined)
  const invalid = (key: (typeof FIELDS)[number]) => (errors[key] ? true : undefined)
  const fieldError = (key: (typeof FIELDS)[number]) =>
    errors[key] ? (
      <p id={ids[key].error} className="field-error">
        {errors[key]}
      </p>
    ) : null

  const openSprints = sprints.filter((s) => s.status !== 'completed')
  const sprintDefault = defaultSprintId === undefined ? (activeSprint?.id ?? '') : (defaultSprintId ?? '')
  const selectedLabels = new Set(Array.isArray(values?.labels) ? values.labels : [])

  return (
    <Modal title="New issue" description={`${board.key} · ${board.name}`} size="lg" onClose={onClose}>
      <form
        key={state.version}
        action={formAction}
        noValidate
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.requestSubmit()
          }
        }}
      >
        <ModalBody className="space-y-4">
          {state.formError && (
            <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-xs text-danger">
              {state.formError}
            </p>
          )}
          <div>
            <label htmlFor={ids.title.input} className="field-label">
              Title <span aria-hidden className="text-danger">*</span>
            </label>
            <input
              id={ids.title.input}
              name="title"
              defaultValue={str('title')}
              placeholder="Short, specific summary"
              data-autofocus
              autoFocus={state.version > 0}
              autoComplete="off"
              required
              aria-invalid={invalid('title')}
              aria-describedby={describedBy('title')}
              className="input h-9 text-sm"
            />
            {fieldError('title')}
          </div>
          <div>
            <label htmlFor={ids.description.input} className="field-label">
              Description <span className="font-normal text-fg-subtle">(Markdown)</span>
            </label>
            <textarea
              id={ids.description.input}
              name="description"
              rows={5}
              defaultValue={str('description')}
              placeholder={'## Context\n\n## Acceptance criteria\n- [ ] …'}
              aria-describedby={describedBy('description')}
              className="input resize-y font-mono text-xs"
            />
            {fieldError('description')}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor={ids.status.input} className="field-label">
                Status
              </label>
              <select id={ids.status.input} name="status" defaultValue={str('status', defaultStatus ?? columns[1]?.id ?? columns[0]?.id)} className="input">
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={ids.priority.input} className="field-label">
                Priority
              </label>
              <select id={ids.priority.input} name="priority" defaultValue={str('priority', 'medium')} className="input">
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={ids.assignee.input} className="field-label">
                Assignee
              </label>
              <select id={ids.assignee.input} name="assignee" defaultValue={str('assignee')} className="input">
                <option value="">Unassigned</option>
                {Object.values(users)
                  .filter((u) => !u.isBot)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label htmlFor={ids.sprintId.input} className="field-label">
                Sprint
              </label>
              <select id={ids.sprintId.input} name="sprintId" defaultValue={str('sprintId', sprintDefault)} className="input">
                <option value="">Backlog</option>
                {openSprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.status === 'active' ? ' (active)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={ids.storyPoints.input} className="field-label">
                Story points
              </label>
              <input
                id={ids.storyPoints.input}
                name="storyPoints"
                type="number"
                min={0}
                max={100}
                inputMode="numeric"
                defaultValue={str('storyPoints')}
                aria-invalid={invalid('storyPoints')}
                aria-describedby={describedBy('storyPoints')}
                className="input"
              />
              {fieldError('storyPoints')}
            </div>
            <div>
              <label htmlFor={ids.dueDate.input} className="field-label">
                Due date
              </label>
              <input
                id={ids.dueDate.input}
                name="dueDate"
                type="date"
                defaultValue={str('dueDate')}
                aria-invalid={invalid('dueDate')}
                aria-describedby={describedBy('dueDate')}
                className="input"
              />
              {fieldError('dueDate')}
            </div>
          </div>
          <fieldset>
            <legend className="field-label">Labels</legend>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(labels).map((l) => (
                <label key={l.id} className="chip has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent">
                  <input type="checkbox" name="labels" value={l.id} defaultChecked={selectedLabels.has(l.id)} className="sr-only" />
                  <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: l.color }} />
                  {l.name}
                </label>
              ))}
            </div>
          </fieldset>
        </ModalBody>
        <ModalFooter>
          <span className="mr-auto text-[11px] text-fg-subtle">
            <kbd className="kbd">{modKeyLabel}</kbd> + <kbd className="kbd">↵</kbd> to create
          </span>
          <button type="button" className="btn" onClick={onClose} disabled={isPending}>
            Cancel
          </button>
          <SubmitButton pendingLabel="Creating…">Create issue</SubmitButton>
        </ModalFooter>
      </form>
    </Modal>
  )
}
