import { cn } from '../lib/utils'

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton', className)} />
}

function Loading({ label }: { label: string }) {
  return (
    <span role="status" className="sr-only">
      {label}
    </span>
  )
}

/** Matches the IssueDetailDrawer layout (header, title, fields grid, description, activity). */
export function DrawerBodySkeleton() {
  return (
    <div className="flex h-full flex-col">
      <Loading label="Loading issue…" />
      <div className="flex h-12 items-center gap-3 border-b border-line px-5">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-24" />
        <div className="flex-1" />
        <Skeleton className="size-7" />
        <Skeleton className="size-7" />
      </div>
      <div className="flex-1 space-y-6 overflow-hidden px-6 py-5">
        <Skeleton className="h-7 w-4/5" />
        <div className="grid grid-cols-2 gap-x-6 gap-y-3">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <ActivitySkeleton />
      </div>
    </div>
  )
}

export function ActivitySkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="size-6 shrink-0 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-3.5 w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function PaletteSkeleton() {
  return (
    <div aria-hidden>
      <div className="flex h-12 items-center gap-3 border-b border-line px-4">
        <Skeleton className="size-4" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="p-2">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex h-9 items-center gap-3 px-2">
            <Skeleton className="size-4" />
            <Skeleton className={cn('h-3.5', i % 2 ? 'w-48' : 'w-64')} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Matches SprintAnalyticsModal: KPI row, burndown chart, two breakdown panels. */
export function AnalyticsSkeleton() {
  return (
    <div className="space-y-5 px-5 py-4">
      <Loading label="Loading sprint analytics…" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[72px]" />
        ))}
      </div>
      <Skeleton className="h-[240px]" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-[180px]" />
        <Skeleton className="h-[180px]" />
      </div>
    </div>
  )
}
