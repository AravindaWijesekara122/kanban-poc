import { Funnel } from 'lucide-react'
import { startTransition, useRef, useState } from 'react'
import { Avatar } from '../../../shared/components/Avatar'
import { Popover } from '../../../shared/components/Popover'
import { PRIORITY_META } from '../../../shared/lib/priority'
import { cn, toggleInArray } from '../../../shared/lib/utils'
import { ME, type DueFilter, type FilterState } from '../../../shared/types'
import { PRIORITIES } from '../../../shared/types/schemas'
import { useSelf } from '../../collaboration/useRealtime'
import { useBoardData, useUIActions, useUIState } from '../context/hooks'
import { countActiveFilters, UNASSIGNED } from '../hooks/useFilteredIssues'

const DUE_OPTIONS: Array<{ value: DueFilter; label: string }> = [
  { value: 'any', label: 'Any time' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'due_soon', label: 'Due in 3 days' },
]

export function FilterMenu() {
  const { filters } = useUIState()
  const { setFilters, clearFilters } = useUIActions()
  const { users, labels } = useBoardData()
  const self = useSelf()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const active = countActiveFilters(filters)

  // Facet changes re-filter hundreds of cards; mark them non-urgent so the UI stays responsive.
  const update = (next: Partial<FilterState>) => startTransition(() => setFilters({ ...filters, ...next }))

  const people = [
    { id: ME, name: `Me (${self.name.split(' ')[0]})`, person: { name: self.name, initials: self.initials, color: self.color } },
    ...Object.values(users)
      .filter((u) => !u.isBot)
      .map((u) => ({ id: u.id, name: u.name, person: u })),
    { id: UNASSIGNED, name: 'Unassigned', person: null },
  ]

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={cn('btn', active > 0 && 'border-accent/40 text-accent')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Funnel className="size-3.5" aria-hidden />
        Filter
        {active > 0 && <span className="rounded bg-accent-soft px-1 text-[11px] tabular-nums">{active}</span>}
      </button>
      {open && (
        <Popover anchorRef={trigger} onClose={() => setOpen(false)} label="Filters" className="w-[340px] p-3">
          <div className="space-y-4">
            <fieldset>
              <legend className="field-label">Assignee</legend>
              <div className="flex flex-wrap gap-1.5">
                {people.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="chip"
                    aria-pressed={filters.assignees.includes(p.id)}
                    onClick={() => update({ assignees: toggleInArray(filters.assignees, p.id) })}
                  >
                    <Avatar person={p.person} size="xs" decorative />
                    {p.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="field-label">Priority</legend>
              <div className="flex flex-wrap gap-1.5">
                {PRIORITIES.map((p) => {
                  const Icon = PRIORITY_META[p].icon
                  return (
                    <button
                      key={p}
                      type="button"
                      className="chip"
                      aria-pressed={filters.priorities.includes(p)}
                      onClick={() => update({ priorities: toggleInArray(filters.priorities, p) })}
                    >
                      <Icon className={cn('size-3', PRIORITY_META[p].className)} aria-hidden />
                      {PRIORITY_META[p].label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend className="field-label">Label</legend>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(labels).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    className="chip"
                    aria-pressed={filters.labels.includes(l.id)}
                    onClick={() => update({ labels: toggleInArray(filters.labels, l.id) })}
                  >
                    <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: l.color }} />
                    {l.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="field-label">Due date</legend>
              <div className="flex flex-wrap gap-1.5">
                {DUE_OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={filters.due === o.value}
                    className="chip"
                    onClick={() => update({ due: o.value })}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="flex justify-between border-t border-line pt-3">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => startTransition(clearFilters)} disabled={active === 0}>
                Clear all
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          </div>
        </Popover>
      )}
    </>
  )
}
