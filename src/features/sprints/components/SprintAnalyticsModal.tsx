import { lazy, Suspense } from 'react'
import { DefaultFallback, ErrorBoundary } from '../../../shared/components/ErrorBoundary'
import { Modal } from '../../../shared/components/Modal'
import { AnalyticsSkeleton } from '../../../shared/components/Skeletons'
import { useBoardData } from '../../board/context/hooks'
import { analyticsResource } from '../analyticsResource'

// Charts + analytics math are code-split; the modal shell renders instantly with a matching skeleton.
const SprintAnalyticsContent = lazy(() => import('./SprintAnalyticsContent'))

export function SprintAnalyticsModal({ sprintId, onClose }: { sprintId: string; onClose: () => void }) {
  const { sprints } = useBoardData()
  const sprint = sprints[sprintId]
  return (
    <Modal title={`Sprint analytics · ${sprint?.name ?? ''}`} description={sprint?.goal || undefined} size="xl" onClose={onClose}>
      <ErrorBoundary
        name="Sprint analytics"
        onReset={() => analyticsResource.invalidate(sprintId)}
        fallback={(props) => <DefaultFallback {...props} className="min-h-[420px]" />}
      >
        <Suspense fallback={<AnalyticsSkeleton />}>
          <SprintAnalyticsContent sprintId={sprintId} />
        </Suspense>
      </ErrorBoundary>
    </Modal>
  )
}
