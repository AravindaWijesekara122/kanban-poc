import type { Issue } from '../../../shared/types'

export type OptimisticUpdate =
  | { kind: 'move'; issueId: string; status: string; order: number }
  | { kind: 'patch'; issueId: string; changes: Partial<Issue> }
  | { kind: 'create'; issue: Issue }
  | { kind: 'remove'; issueId: string }

export function optimisticTargetId(update: OptimisticUpdate): string {
  return update.kind === 'create' ? update.issue.id : update.issueId
}

export function applyOptimistic(issues: Record<string, Issue>, update: OptimisticUpdate): Record<string, Issue> {
  switch (update.kind) {
    case 'create':
      return { ...issues, [update.issue.id]: update.issue }
    case 'remove': {
      const next = { ...issues }
      delete next[update.issueId]
      return next
    }
    case 'move': {
      const issue = issues[update.issueId]
      return issue ? { ...issues, [issue.id]: { ...issue, status: update.status, order: update.order } } : issues
    }
    case 'patch': {
      const issue = issues[update.issueId]
      return issue ? { ...issues, [issue.id]: { ...issue, ...update.changes } } : issues
    }
  }
}
