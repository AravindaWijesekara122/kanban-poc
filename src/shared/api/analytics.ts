import { addDays, diffDays } from '../lib/dates'
import { createRng, hashString } from '../lib/rng'
import type { Column, Issue, Priority, Sprint } from '../types'

export interface BurndownPoint {
  date: string
  ideal: number
  remaining: number | null
}

export interface SprintAnalytics {
  sprintId: string
  totalIssues: number
  doneIssues: number
  totalPoints: number
  donePoints: number
  daysTotal: number
  daysElapsed: number
  scopeAdded: number
  burndown: BurndownPoint[]
  byAssignee: Array<{ userId: string | null; total: number; done: number; points: number }>
  byPriority: Array<{ priority: Priority; total: number; done: number }>
  byStatus: Array<{ columnId: string; name: string; category: Column['category']; count: number }>
  velocity: Array<{ label: string; points: number }>
  generatedAt: string
}

export interface AnalyticsInput {
  sprint: Sprint
  issues: Issue[]
  columns: Column[]
  today: string
}

const PRIORITY_ORDER: Priority[] = ['urgent', 'high', 'medium', 'low']

export function computeSprintAnalytics({ sprint, issues, columns, today }: AnalyticsInput): SprintAnalytics {
  const doneColumns = new Set(columns.filter((c) => c.category === 'done').map((c) => c.id))
  const isDone = (i: Issue) => doneColumns.has(i.status)
  const points = (i: Issue) => i.storyPoints ?? 0

  const totalPoints = issues.reduce((s, i) => s + points(i), 0)
  const done = issues.filter(isDone)
  const daysTotal = Math.max(1, diffDays(sprint.startDate, sprint.endDate))
  const daysElapsed = Math.min(daysTotal, Math.max(0, diffDays(sprint.startDate, today)))

  const burndown: BurndownPoint[] = []
  for (let d = 0; d <= daysTotal; d++) {
    const date = addDays(sprint.startDate, d)
    const burned = done.filter((i) => i.updatedAt.slice(0, 10) <= date).reduce((s, i) => s + points(i), 0)
    burndown.push({
      date,
      ideal: Math.round(totalPoints * (1 - d / daysTotal) * 10) / 10,
      remaining: date <= today ? totalPoints - burned : null,
    })
  }

  const assigneeMap = new Map<string | null, { total: number; done: number; points: number }>()
  for (const issue of issues) {
    const row = assigneeMap.get(issue.assignee) ?? { total: 0, done: 0, points: 0 }
    row.total++
    row.points += points(issue)
    if (isDone(issue)) row.done++
    assigneeMap.set(issue.assignee, row)
  }

  const rng = createRng(hashString(sprint.id))
  const velocity = Array.from({ length: 4 }, (_, i) => ({
    label: `−${4 - i}`,
    points: Math.round(Math.max(8, totalPoints) * (0.55 + rng.next() * 0.4)),
  }))
  velocity.push({ label: 'Now', points: done.reduce((s, i) => s + points(i), 0) })

  return {
    sprintId: sprint.id,
    totalIssues: issues.length,
    doneIssues: done.length,
    totalPoints,
    donePoints: done.reduce((s, i) => s + points(i), 0),
    daysTotal,
    daysElapsed,
    scopeAdded: issues.filter((i) => i.createdAt.slice(0, 10) > sprint.startDate).length,
    burndown,
    byAssignee: [...assigneeMap.entries()]
      .map(([userId, row]) => ({ userId, ...row }))
      .sort((a, b) => b.points - a.points),
    byPriority: PRIORITY_ORDER.map((priority) => {
      const subset = issues.filter((i) => i.priority === priority)
      return { priority, total: subset.length, done: subset.filter(isDone).length }
    }),
    byStatus: [...columns]
      .sort((a, b) => a.order - b.order)
      .map((c) => ({
        columnId: c.id,
        name: c.name,
        category: c.category,
        count: issues.filter((i) => i.status === c.id).length,
      })),
    velocity,
    generatedAt: new Date().toISOString(),
  }
}
