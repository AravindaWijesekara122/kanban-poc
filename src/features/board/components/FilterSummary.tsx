import { X } from 'lucide-react'
import { startTransition } from 'react'
import { PRIORITY_META } from '../../../shared/lib/priority'
import { ME, type FilterState } from '../../../shared/types'
import { useBoardData, useUIActions, useUIState } from '../context/hooks'
import { countActiveFilters, UNASSIGNED } from '../hooks/useFilteredIssues'

interface FilterSummaryProps {
  shown: number
  total: number
}

/** Removable chips for every active facet, plus a live result count (announced politely). */
export function FilterSummary({ shown, total }: FilterSummaryProps) {
  const { filters, query } = useUIState()
  const { setFilters, clearFilters } = useUIActions()
  const { users, labels } = useBoardData()
  if (countActiveFilters(filters) === 0 && query.trim() === '') return null

  const update = (next: Partial<FilterState>) => startTransition(() => setFilters({ ...filters, ...next }))
  const chips: Array<{ key: string; label: string; remove: () => void }> = [
    ...filters.assignees.map((a) => ({
      key: `a-${a}`,
      label: a === ME ? 'Assignee: me' : a === UNASSIGNED ? 'Unassigned' : `Assignee: ${users[a]?.name ?? a}`,
      remove: () => update({ assignees: filters.assignees.filter((x) => x !== a) }),
    })),
    ...filters.priorities.map((p) => ({
      key: `p-${p}`,
      label: `Priority: ${PRIORITY_META[p].label}`,
      remove: () => update({ priorities: filters.priorities.filter((x) => x !== p) }),
    })),
    ...filters.labels.map((l) => ({
      key: `l-${l}`,
      label: `Label: ${labels[l]?.name ?? l}`,
      remove: () => update({ labels: filters.labels.filter((x) => x !== l) }),
    })),
    ...(filters.due !== 'any'
      ? [{ key: 'due', label: filters.due === 'overdue' ? 'Overdue' : 'Due soon', remove: () => update({ due: 'any' }) }]
      : []),
  ]

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface px-4 py-1.5">
      <span role="status" className="mr-1 text-xs text-fg-muted tabular-nums">
        {shown} of {total} issues
      </span>
      {query.trim() && <span className="chip cursor-default">“{query.trim()}”</span>}
      {chips.map((c) => (
        <button key={c.key} type="button" className="chip" onClick={c.remove} aria-label={`Remove filter ${c.label}`}>
          {c.label}
          <X className="size-3" aria-hidden />
        </button>
      ))}
      <button type="button" className="btn btn-ghost btn-sm ml-auto" onClick={() => startTransition(clearFilters)}>
        Clear all
      </button>
    </div>
  )
}
