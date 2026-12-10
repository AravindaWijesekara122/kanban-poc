import { RefreshCw } from 'lucide-react'
import { use, useState, useTransition } from 'react'
import type { AnalyticsInput, SprintAnalytics } from '../../../shared/api/analytics'
import { Avatar } from '../../../shared/components/Avatar'
import { PRIORITY_META } from '../../../shared/lib/priority'
import { useToday } from '../../../shared/hooks/useClock'
import { formatShortDate } from '../../../shared/lib/dates'
import { cn } from '../../../shared/lib/utils'
import type { BoardData } from '../../../shared/types'
import { useBoardData } from '../../board/context/hooks'
import { boardColumns } from '../../board/context/selectors'
import { analyticsResource } from '../analyticsResource'

function buildInput(data: BoardData, sprintId: string, today: string): AnalyticsInput {
  const sprint = data.sprints[sprintId]
  if (!sprint) throw new Error('This sprint no longer exists')
  return {
    sprint,
    issues: Object.values(data.issues).filter((i) => i.sprintId === sprintId && !i.archived),
    columns: boardColumns(data, sprint.boardId),
    today,
  }
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <p className="text-xs text-fg-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      <p className="text-[11px] text-fg-subtle">{hint}</p>
    </div>
  )
}

function Burndown({ analytics }: { analytics: SprintAnalytics }) {
  const W = 640
  const H = 220
  const P = { l: 36, r: 12, t: 12, b: 26 }
  const points = analytics.burndown
  const maxY = Math.max(1, analytics.totalPoints)
  const x = (i: number) => P.l + (i / Math.max(1, points.length - 1)) * (W - P.l - P.r)
  const y = (v: number) => P.t + (1 - v / maxY) * (H - P.t - P.b)
  const ideal = points.map((p, i) => `${x(i)},${y(p.ideal)}`).join(' ')
  const actual = points.filter((p) => p.remaining !== null)
  const actualPath = actual.map((p, i) => `${x(i)},${y(p.remaining ?? 0)}`).join(' ')
  const area = actual.length ? `${x(0)},${y(0)} ${actualPath} ${x(actual.length - 1)},${y(0)}` : ''
  const latest = actual.at(-1)

  return (
    <figure className="rounded-lg border border-line p-3">
      <figcaption className="mb-2 flex items-center justify-between text-xs">
        <span className="font-medium text-fg">Burndown (story points)</span>
        <span className="flex items-center gap-3 text-fg-subtle">
          <span className="inline-flex items-center gap-1">
            <span className="h-0.5 w-3 bg-accent-strong" aria-hidden /> Remaining
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-0 w-3 border-t border-dashed border-fg-subtle" aria-hidden /> Ideal
          </span>
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[200px] w-full"
        role="img"
        aria-label={`Burndown: ${latest?.remaining ?? analytics.totalPoints} of ${analytics.totalPoints} points remaining after day ${analytics.daysElapsed} of ${analytics.daysTotal}.`}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(maxY * t)} y2={y(maxY * t)} stroke="var(--line)" strokeWidth={1} />
            <text x={P.l - 6} y={y(maxY * t) + 3} textAnchor="end" fontSize={10} fill="var(--fg-subtle)">
              {Math.round(maxY * t)}
            </text>
          </g>
        ))}
        <polygon points={area} fill="var(--accent-strong)" opacity={0.1} />
        <polyline points={ideal} fill="none" stroke="var(--fg-subtle)" strokeDasharray="4 4" strokeWidth={1.5} />
        <polyline points={actualPath} fill="none" stroke="var(--accent-strong)" strokeWidth={2} strokeLinejoin="round" />
        {latest && <circle cx={x(actual.length - 1)} cy={y(latest.remaining ?? 0)} r={3.5} fill="var(--accent-strong)" />}
        <text x={P.l} y={H - 6} fontSize={10} fill="var(--fg-subtle)">
          {formatShortDate(points[0].date)}
        </text>
        <text x={W - P.r} y={H - 6} fontSize={10} textAnchor="end" fill="var(--fg-subtle)">
          {formatShortDate(points[points.length - 1].date)}
        </text>
      </svg>
    </figure>
  )
}

export default function SprintAnalyticsContent({ sprintId }: { sprintId: string }) {
  const data = useBoardData()
  const today = useToday()
  // Frozen when opened so live edits don't re-suspend the view; "Refresh" re-reads inside a transition,
  // which keeps the current charts on screen while the new promise resolves.
  const [input, setInput] = useState(() => buildInput(data, sprintId, today))
  const [isPending, startTransition] = useTransition()
  const analytics = use(analyticsResource.read(input))

  const issuePct = analytics.totalIssues ? Math.round((analytics.doneIssues / analytics.totalIssues) * 100) : 0
  const pointPct = analytics.totalPoints ? Math.round((analytics.donePoints / analytics.totalPoints) * 100) : 0
  const maxVelocity = Math.max(1, ...analytics.velocity.map((v) => v.points))
  const statusTotal = Math.max(1, analytics.byStatus.reduce((s, c) => s + c.count, 0))
  const STATUS_COLORS = ['#94a3b8', '#60a5fa', '#f59e0b', '#a78bfa', '#22c55e', '#f472b6', '#2dd4bf']

  return (
    <div className={cn('space-y-5 px-5 py-4 transition-opacity', isPending && 'opacity-60')}>
      <div className="flex items-center justify-between text-[11px] text-fg-subtle">
        <span>Generated {new Date(analytics.generatedAt).toLocaleTimeString()}</span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => startTransition(() => setInput(buildInput(data, sprintId, today)))}
          disabled={isPending}
        >
          <RefreshCw className={cn('size-3.5', isPending && 'animate-spin')} aria-hidden />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Issues done" value={`${issuePct}%`} hint={`${analytics.doneIssues} of ${analytics.totalIssues}`} />
        <Kpi label="Points burned" value={`${pointPct}%`} hint={`${analytics.donePoints} of ${analytics.totalPoints} pts`} />
        <Kpi label="Time elapsed" value={`${analytics.daysElapsed}/${analytics.daysTotal}d`} hint="sprint days" />
        <Kpi label="Scope added" value={String(analytics.scopeAdded)} hint="issues after start" />
      </div>

      <Burndown analytics={analytics} />

      <div>
        <p className="mb-1.5 text-xs font-medium">Status distribution</p>
        <div className="flex h-3 overflow-hidden rounded-full bg-surface-3" role="img" aria-label={analytics.byStatus.map((s) => `${s.name}: ${s.count}`).join(', ')}>
          {analytics.byStatus.map((s, i) => (
            <div key={s.columnId} style={{ width: `${(s.count / statusTotal) * 100}%`, backgroundColor: STATUS_COLORS[i % STATUS_COLORS.length] }} />
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-fg-muted">
          {analytics.byStatus.map((s, i) => (
            <span key={s.columnId} className="inline-flex items-center gap-1">
              <span aria-hidden className="size-2 rounded-sm" style={{ backgroundColor: STATUS_COLORS[i % STATUS_COLORS.length] }} />
              {s.name} {s.count}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-lg border border-line p-3">
          <h3 className="mb-2 text-xs font-medium">Load by assignee</h3>
          <ul className="space-y-2">
            {analytics.byAssignee.slice(0, 7).map((row) => {
              const user = row.userId ? data.users[row.userId] : null
              return (
                <li key={row.userId ?? 'none'} className="flex items-center gap-2 text-xs">
                  <Avatar person={user} size="sm" decorative />
                  <span className="w-24 truncate text-fg-muted">{user?.name ?? 'Unassigned'}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
                    <div className="h-full rounded-full bg-success" style={{ width: `${(row.done / Math.max(1, row.total)) * 100}%` }} />
                  </div>
                  <span className="w-16 text-right text-fg-subtle tabular-nums">
                    {row.done}/{row.total} · {row.points}p
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
        <section className="rounded-lg border border-line p-3">
          <h3 className="mb-2 text-xs font-medium">Velocity (points per sprint)</h3>
          <div className="flex h-28 items-end gap-2" role="img" aria-label={analytics.velocity.map((v) => `${v.label}: ${v.points}`).join(', ')}>
            {analytics.velocity.map((v, i) => (
              <div key={v.label} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-fg-subtle tabular-nums">{v.points}</span>
                <div
                  className={cn('w-full rounded-t', i === analytics.velocity.length - 1 ? 'bg-accent-strong' : 'bg-surface-3')}
                  style={{ height: `${(v.points / maxVelocity) * 80}px` }}
                />
                <span className="text-[10px] text-fg-subtle">{v.label}</span>
              </div>
            ))}
          </div>
          <h3 className="mt-3 mb-1.5 text-xs font-medium">By priority</h3>
          <div className="grid grid-cols-4 gap-2 text-center">
            {analytics.byPriority.map((p) => (
              <div key={p.priority} className="rounded-md bg-surface-2 py-1.5">
                <p className={cn('text-sm font-semibold tabular-nums', PRIORITY_META[p.priority].className)}>
                  {p.done}/{p.total}
                </p>
                <p className="text-[10px] text-fg-subtle">{PRIORITY_META[p.priority].label}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
