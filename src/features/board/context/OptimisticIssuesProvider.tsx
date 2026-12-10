import { useMemo, useOptimistic, type ReactNode } from 'react'
import { OptimisticContext, type OptimisticValue } from './contexts'
import { useBoardData } from './hooks'
import { applyOptimistic, optimisticTargetId, type OptimisticUpdate } from './optimistic'

const NO_PENDING: ReadonlySet<string> = new Set()

const addPendingId = (set: ReadonlySet<string>, id: string): ReadonlySet<string> => new Set(set).add(id)

/**
 * Overlays in-flight mutations on top of the committed store. When the surrounding transition
 * settles, React drops the overlay automatically — success shows the committed state, failure
 * shows the previous state (an automatic rollback with no manual bookkeeping).
 */
export function OptimisticIssuesProvider({ children }: { children: ReactNode }) {
  const data = useBoardData()
  const [issues, addOptimisticIssue] = useOptimistic(data.issues, applyOptimistic)
  const [pendingIds, addPending] = useOptimistic(NO_PENDING, addPendingId)

  const value = useMemo<OptimisticValue>(
    () => ({
      issues,
      pendingIds,
      addOptimistic: (update: OptimisticUpdate) => {
        addOptimisticIssue(update)
        addPending(optimisticTargetId(update))
      },
    }),
    [issues, pendingIds, addOptimisticIssue, addPending],
  )

  return <OptimisticContext value={value}>{children}</OptimisticContext>
}
