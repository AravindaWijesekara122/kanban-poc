import { addDays, toISODate } from '../lib/dates'
import { createRng, hashString, type Rng } from '../lib/rng'
import type {
  ActivityItem,
  Board,
  BoardData,
  Column,
  ColumnCategory,
  FilterPreset,
  Issue,
  Label,
  Priority,
  Sprint,
  Subtask,
  User,
} from '../types'
import { ME } from '../types'

export const USERS: User[] = [
  { id: 'u-alex', name: 'Alex Rivera', initials: 'AR', color: '#6366f1', title: 'Staff Engineer' },
  { id: 'u-maya', name: 'Maya Chen', initials: 'MC', color: '#ec4899', title: 'Frontend Engineer' },
  { id: 'u-sam', name: 'Sam Okafor', initials: 'SO', color: '#10b981', title: 'Backend Engineer' },
  { id: 'u-priya', name: 'Priya Nair', initials: 'PN', color: '#f59e0b', title: 'Product Designer' },
  { id: 'u-leo', name: 'Leo Martins', initials: 'LM', color: '#06b6d4', title: 'Site Reliability' },
  { id: 'u-zoe', name: 'Zoe Kim', initials: 'ZK', color: '#8b5cf6', title: 'Product Manager' },
  { id: 'u-omar', name: 'Omar Haddad', initials: 'OH', color: '#ef4444', title: 'Mobile Engineer' },
  { id: 'u-ivy', name: 'Ivy Larsen', initials: 'IL', color: '#84cc16', title: 'QA Engineer' },
]

export const BOT_USER: User = {
  id: 'u-bot',
  name: 'Ava (bot)',
  initials: 'AV',
  color: '#0ea5e9',
  title: 'Simulated collaborator',
  isBot: true,
}

export const LABELS: Label[] = [
  { id: 'lbl-bug', name: 'Bug', color: '#ef4444' },
  { id: 'lbl-feature', name: 'Feature', color: '#8b5cf6' },
  { id: 'lbl-debt', name: 'Tech debt', color: '#f59e0b' },
  { id: 'lbl-perf', name: 'Performance', color: '#06b6d4' },
  { id: 'lbl-security', name: 'Security', color: '#e11d48' },
  { id: 'lbl-ux', name: 'UX', color: '#ec4899' },
  { id: 'lbl-infra', name: 'Infra', color: '#64748b' },
  { id: 'lbl-docs', name: 'Docs', color: '#10b981' },
]

const COLUMN_NAMES: Record<ColumnCategory, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  in_progress: 'In Progress',
  review: 'In Review',
  done: 'Done',
}
const CATEGORIES: ColumnCategory[] = ['backlog', 'todo', 'in_progress', 'review', 'done']

const ENG_TITLES = [
  'Migrate auth service to OAuth 2.1 with PKCE',
  'p95 latency spike on /v2/search after index rebuild',
  'Add idempotency keys to payment webhooks',
  'Rate limiter drops requests during deploy rollouts',
  'Implement SCIM provisioning for enterprise SSO',
  'Websocket reconnect storms after LB failover',
  'Replace moment.js with date-fns across dashboard',
  'Flaky e2e: checkout flow times out on CI',
  'Add OpenTelemetry tracing to job workers',
  'Session tokens not revoked after password reset',
  'Paginate audit log API with cursor tokens',
  'Dark mode contrast issues in settings panels',
  'Virtualize the activity feed for large workspaces',
  'Upgrade Postgres 14 → 16 on primary cluster',
  'Background export jobs leak file handles',
  'Add CSP headers and remove inline scripts',
  'Feature flag SDK: support percentage rollouts',
  'Cache org permissions in Redis with TTL',
  'CSV import silently drops rows with BOM',
  'Expose usage metering events to billing service',
  'Deep links open wrong workspace on iOS',
  'Improve cold start time of the API gateway',
  'Rotate leaked staging API keys and add scanner',
  'Notification digest sends duplicate emails',
  'Add keyboard shortcuts to the issue editor',
  'Kafka consumer lag alerts are too noisy',
  'Search: support quoted phrases and filters',
  'Memory leak in realtime presence service',
  'Write runbook for regional failover',
  'Move image resizing to edge workers',
  'Billing page crashes for legacy annual plans',
  'Add retry with jitter to outbound webhooks',
  'Accessibility audit of onboarding wizard',
  'Unify error envelopes across REST endpoints',
  'Admin console: bulk deactivate users',
  'Reduce bundle size of the editor chunk by 30%',
  'GraphQL N+1 queries on project dashboard',
  'Signed URLs expire before large uploads finish',
  'Add SLO dashboards for core APIs',
  'Timezone bug in recurring reminders',
  'Harden file upload MIME validation',
  'Migrate cron jobs to the workflow engine',
  'API keys: add scopes and last-used timestamp',
  'Mobile: offline queue for comment drafts',
  'Deprecate v1 webhooks with sunset headers',
  'Add structured logging to auth service',
  'Workspace switcher is slow with 200+ workspaces',
  'Implement soft delete for projects',
  'Fix race condition in invite acceptance',
  'Add Playwright smoke suite to release pipeline',
]

const DSN_TITLES = [
  'Define elevation tokens for dark theme',
  'Audit color contrast for status badges',
  'Design empty states for search results',
  'Button component: add loading and icon-only variants',
  'Unify spacing scale across marketing and app',
  'Redesign command palette result grouping',
  'Create illustration set for onboarding',
  'Document focus ring guidelines',
  'Data table: sticky headers and column resize',
  'Motion guidelines respecting reduced motion',
  'Toast component: stacking and undo action',
  'Date picker keyboard interactions',
  'Avatar stack overflow behaviour',
  'Form validation message patterns',
  'Dropdown menu: typeahead and submenus',
  'Iconography: migrate to 1.5px stroke set',
  'Responsive grid tokens for tablets',
  'Tooltip delay and placement rules',
  'Design review checklist in Figma',
  'Skeleton loader shapes for core layouts',
]

const VERBS = ['Refactor', 'Harden', 'Instrument', 'Optimize', 'Document', 'Localize', 'Audit', 'Cache', 'Paginate', 'Redesign', 'Add retries to', 'Add metrics for']
const SUBJECTS = [
  'billing webhooks',
  'search indexer',
  'notification service',
  'session store',
  'GraphQL gateway',
  'CSV export',
  'audit log',
  'image pipeline',
  'onboarding flow',
  'admin console',
  'SSO login',
  'email templates',
  'usage metering',
  'permissions matrix',
  'workspace settings',
  'background jobs',
  'mobile push',
  'file previews',
]

const CONTEXTS = [
  'Customers on the enterprise tier reported this during the last QBR. It blocks two renewals this quarter.',
  'Surfaced by the on-call rotation — we saw it three times last week, each time during peak traffic.',
  'This is a prerequisite for the Q3 platform roadmap and unblocks the integrations team.',
  'Support tickets mentioning this have doubled since the last release.',
  'Raised in the architecture review; current approach will not scale past ~10k concurrent users.',
  'Low effort, high impact cleanup we keep postponing. Let us finally do it this sprint.',
]

const CRITERIA = [
  'Behaviour is covered by automated checks',
  'Metrics are visible in the service dashboard',
  'No regression in p95 latency',
  'Docs updated in the engineering handbook',
  'Feature flag guards the rollout',
  'Works with keyboard only and screen readers',
  'Error states are handled and user-facing copy reviewed',
  'Rollback plan documented',
]

const SUBTASK_TITLES = [
  'Write technical design note',
  'Implement happy path',
  'Handle error and empty states',
  'Add automated coverage',
  'Update API docs',
  'QA on staging',
  'Add feature flag',
  'Instrument metrics',
  'Review with design',
  'Accessibility pass',
  'Load test',
  'Write migration script',
  'Update changelog',
]

const COMMENTS = [
  "Repro'd on staging — only happens when the session token is older than 15 minutes.",
  'I can pair on this tomorrow morning if that helps unblock.',
  'Left a few comments on the PR. Mostly naming, logic looks solid. 👍',
  'Heads up: this touches the same module as the billing refactor. Let us coordinate merges.',
  'Moved the edge cases into a follow-up so we can ship the core fix first.',
  'QA passed on staging. Ready for release once the flag is configured.',
  'Do we have metrics on how many workspaces are affected?',
  'Design for the error state is in Figma — see the **Edge cases** page.',
  'Bumped priority: two enterprise customers escalated this today.',
  'Root cause was a missing index on `org_id, created_at`. Migration is up for review.',
]

function makeTitles(base: readonly string[], count: number, rng: Rng): string[] {
  const titles = rng.sample(base, base.length)
  const seen = new Set(titles)
  let collisions = 0
  while (titles.length < count) {
    let title = `${rng.pick(VERBS)} ${rng.pick(SUBJECTS)}`
    if (seen.has(title) && ++collisions < 20) continue
    if (seen.has(title)) title = `${title} — phase ${titles.length}`
    collisions = 0
    seen.add(title)
    titles.push(title)
  }
  return titles.slice(0, count)
}

function makeDescription(rng: Rng): string {
  const criteria = rng.sample(CRITERIA, rng.int(2, 4))
  return [
    '## Context',
    rng.pick(CONTEXTS),
    '',
    '## Acceptance criteria',
    ...criteria.map((c, i) => `- [${i === 0 && rng.chance(0.4) ? 'x' : ' '}] ${c}`),
    '',
    rng.chance(0.4) ? '> Related: see the incident review in `#eng-incidents`.' : '',
  ]
    .join('\n')
    .trim()
}

function makeSubtasks(rng: Rng, issueKey: string, allDone: boolean): Subtask[] {
  const count = rng.weighted<number>([
    [0, 3],
    [2, 2],
    [3, 3],
    [4, 2],
    [5, 1],
  ])
  return rng.sample(SUBTASK_TITLES, count).map((title, i) => ({
    id: `${issueKey}-st${i + 1}`,
    title,
    done: allDone || rng.chance(0.35),
  }))
}

const PRIORITY_WEIGHTS: ReadonlyArray<readonly [Priority, number]> = [
  ['urgent', 1],
  ['high', 3],
  ['medium', 5],
  ['low', 3],
]
const POINTS: ReadonlyArray<number | null> = [1, 2, 3, 3, 5, 5, 8, 13, null]

interface BoardSeedConfig {
  board: Omit<Board, 'nextIssueNumber'>
  firstNumber: number
  titles: readonly string[]
  sprintCounts: Record<ColumnCategory, number>
  plannedCount: number
  backlogCount: number
  wip: Partial<Record<ColumnCategory, number>>
  activeSprint: Pick<Sprint, 'id' | 'name' | 'goal'>
  plannedSprint: Pick<Sprint, 'id' | 'name' | 'goal'>
  labelPool: string[]
}

const BOARD_CONFIGS: BoardSeedConfig[] = [
  {
    board: {
      id: 'brd-eng',
      key: 'ENG',
      name: 'Platform Engineering',
      description: 'Core platform, APIs and reliability',
      color: '#6366f1',
      order: 0,
    },
    firstNumber: 101,
    titles: ENG_TITLES,
    sprintCounts: { backlog: 6, todo: 44, in_progress: 14, review: 10, done: 12 },
    plannedCount: 14,
    backlogCount: 30,
    wip: { in_progress: 10, review: 10 },
    activeSprint: { id: 'spr-eng-23', name: 'Sprint 23', goal: 'Ship SSO GA and cut p95 API latency below 250ms' },
    plannedSprint: { id: 'spr-eng-24', name: 'Sprint 24', goal: 'Billing v2 migration and observability' },
    labelPool: ['lbl-bug', 'lbl-feature', 'lbl-debt', 'lbl-perf', 'lbl-security', 'lbl-infra', 'lbl-docs'],
  },
  {
    board: {
      id: 'brd-dsn',
      key: 'DSN',
      name: 'Design System',
      description: 'Tokens, components and guidelines',
      color: '#ec4899',
      order: 1,
    },
    firstNumber: 1,
    titles: DSN_TITLES,
    sprintCounts: { backlog: 3, todo: 9, in_progress: 6, review: 4, done: 6 },
    plannedCount: 6,
    backlogCount: 12,
    wip: { in_progress: 6, review: 5 },
    activeSprint: { id: 'spr-dsn-11', name: 'Cycle 11', goal: 'Dark theme parity for all core components' },
    plannedSprint: { id: 'spr-dsn-12', name: 'Cycle 12', goal: 'Data table and date picker v2' },
    labelPool: ['lbl-ux', 'lbl-feature', 'lbl-docs', 'lbl-bug', 'lbl-debt'],
  },
]

export const columnId = (boardId: string, category: ColumnCategory) => `col-${boardId.replace('brd-', '')}-${category}`

export function createSeedData(): BoardData {
  const rng = createRng(20261210)
  const now = Date.now()
  const today = toISODate(new Date())
  const isoAgo = (days: number) => new Date(now - days * 86_400_000 - rng.int(0, 86_000) * 1000).toISOString()

  const data: BoardData = {
    version: 1,
    boards: {},
    columns: {},
    issues: {},
    sprints: {},
    presets: {},
    users: Object.fromEntries([...USERS, BOT_USER].map((u) => [u.id, u])),
    labels: Object.fromEntries(LABELS.map((l) => [l.id, l])),
  }

  for (const cfg of BOARD_CONFIGS) {
    const boardId = cfg.board.id
    CATEGORIES.forEach((category, index) => {
      const id = columnId(boardId, category)
      data.columns[id] = {
        id,
        boardId,
        name: COLUMN_NAMES[category],
        category,
        wipLimit: cfg.wip[category] ?? null,
        order: index * 1000,
      }
    })

    const sprintStart = addDays(today, -6)
    const active: Sprint = {
      ...cfg.activeSprint,
      boardId,
      startDate: sprintStart,
      endDate: addDays(sprintStart, 14),
      status: 'active',
      completedAt: null,
    }
    const planned: Sprint = {
      ...cfg.plannedSprint,
      boardId,
      startDate: active.endDate,
      endDate: addDays(active.endDate, 14),
      status: 'planned',
      completedAt: null,
    }
    data.sprints[active.id] = active
    data.sprints[planned.id] = planned

    type Slot = { category: ColumnCategory; sprintId: string | null }
    const slots: Slot[] = []
    for (const category of CATEGORIES) {
      for (let i = 0; i < cfg.sprintCounts[category]; i++) slots.push({ category, sprintId: active.id })
    }
    for (let i = 0; i < cfg.plannedCount; i++) slots.push({ category: rng.chance(0.6) ? 'todo' : 'backlog', sprintId: planned.id })
    for (let i = 0; i < cfg.backlogCount; i++) slots.push({ category: 'backlog', sprintId: null })

    const titles = makeTitles(cfg.titles, slots.length, rng)
    const orderCursor: Partial<Record<ColumnCategory, number>> = {}

    slots.forEach((slot, i) => {
      const key = `${cfg.board.key}-${cfg.firstNumber + i}`
      const done = slot.category === 'done'
      const createdDaysAgo = rng.int(2, 40)
      const createdAt = isoAgo(createdDaysAgo)
      const updatedAt = done
        ? isoAgo(rng.int(0, 5))
        : isoAgo(Math.max(0, createdDaysAgo - rng.int(1, createdDaysAgo)))
      const order = (orderCursor[slot.category] ?? 0) + 1000
      orderCursor[slot.category] = order
      const issue: Issue = {
        id: key,
        boardId,
        title: titles[i],
        description: makeDescription(rng),
        status: columnId(boardId, slot.category),
        priority: rng.weighted(PRIORITY_WEIGHTS),
        assignee: rng.chance(0.88) ? rng.pick(USERS).id : null,
        labels: rng.sample(cfg.labelPool, rng.weighted<number>([[0, 1], [1, 4], [2, 3], [3, 1]])),
        storyPoints: rng.pick(POINTS),
        dueDate: rng.chance(0.45) ? addDays(today, rng.int(-6, 18)) : null,
        subtasks: makeSubtasks(rng, key, done),
        order,
        sprintId: slot.sprintId,
        archived: false,
        createdAt,
        updatedAt,
        updatedBy: rng.pick(USERS).id,
      }
      data.issues[key] = issue
    })

    data.boards[boardId] = { ...cfg.board, nextIssueNumber: cfg.firstNumber + slots.length }
  }

  const presets: FilterPreset[] = [
    {
      id: 'preset-my-urgent',
      name: 'My Urgent Issues',
      boardId: null,
      query: '',
      filters: { assignees: [ME], priorities: ['urgent', 'high'], labels: [], due: 'any' },
    },
    {
      id: 'preset-overdue-bugs',
      name: 'Overdue bugs',
      boardId: null,
      query: '',
      filters: { assignees: [], priorities: [], labels: ['lbl-bug'], due: 'overdue' },
    },
    {
      id: 'preset-perf',
      name: 'Performance work',
      boardId: 'brd-eng',
      query: '',
      filters: { assignees: [], priorities: [], labels: ['lbl-perf'], due: 'any' },
    },
  ]
  data.presets = Object.fromEntries(presets.map((p) => [p.id, p]))
  return data
}

/** Deterministic history for an issue, generated lazily the first time its activity is fetched. */
export function seedActivity(issue: Issue): ActivityItem[] {
  const rng = createRng(hashString(issue.id))
  const created = new Date(issue.createdAt).getTime()
  const updated = Math.max(created + 60_000, new Date(issue.updatedAt).getTime())
  const at = (fraction: number) => new Date(created + (updated - created) * fraction).toISOString()
  const author = rng.pick(USERS).id
  const items: ActivityItem[] = [
    { id: `${issue.id}-a0`, issueId: issue.id, kind: 'created', actorId: author, createdAt: issue.createdAt },
  ]
  const commentCount = rng.weighted<number>([[0, 3], [1, 3], [2, 2], [3, 1]])
  const fractions = Array.from({ length: commentCount }, () => rng.next()).sort()
  fractions.forEach((f, i) => {
    items.push({
      id: `${issue.id}-c${i}`,
      issueId: issue.id,
      kind: 'comment',
      actorId: rng.pick(USERS).id,
      body: rng.pick(COMMENTS),
      createdAt: at(f * 0.9),
    })
  })
  if (!issue.status.endsWith('-backlog')) {
    items.push({
      id: `${issue.id}-s0`,
      issueId: issue.id,
      kind: 'status',
      actorId: issue.updatedBy ?? author,
      from: 'Backlog',
      to: issue.status,
      createdAt: at(0.95),
    })
  }
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

interface StressOptions {
  board: Board
  columns: Column[]
  sprintId: string | null
  count: number
  maxOrderByColumn: Record<string, number>
  actorId: string
}

export function generateStressIssues({ board, columns, sprintId, count, maxOrderByColumn, actorId }: StressOptions): Issue[] {
  const rng = createRng(Date.now() & 0xffffffff)
  const now = new Date().toISOString()
  const today = toISODate(new Date())
  const weights = columns.map((c) => [c.id, c.category === 'todo' ? 4 : c.category === 'in_progress' ? 2 : 1] as const)
  const cursor = { ...maxOrderByColumn }
  return Array.from({ length: count }, (_, i) => {
    const status = rng.weighted(weights)
    const order = (cursor[status] ?? 0) + 1000
    cursor[status] = order
    const key = `${board.key}-${board.nextIssueNumber + i}`
    return {
      id: key,
      boardId: board.id,
      title: `${rng.pick(VERBS)} ${rng.pick(SUBJECTS)} #${board.nextIssueNumber + i}`,
      description: makeDescription(rng),
      status,
      priority: rng.weighted(PRIORITY_WEIGHTS),
      assignee: rng.chance(0.85) ? rng.pick(USERS).id : null,
      labels: rng.sample(LABELS.map((l) => l.id), rng.int(0, 2)),
      storyPoints: rng.pick(POINTS),
      dueDate: rng.chance(0.3) ? addDays(today, rng.int(-4, 20)) : null,
      subtasks: makeSubtasks(rng, key, false),
      order,
      sprintId,
      archived: false,
      createdAt: now,
      updatedAt: now,
      updatedBy: actorId,
    }
  })
}
