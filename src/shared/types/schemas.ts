import { z } from 'zod'

export const PRIORITIES = ['urgent', 'high', 'medium', 'low'] as const
export const COLUMN_CATEGORIES = ['backlog', 'todo', 'in_progress', 'review', 'done'] as const
export const SPRINT_STATUSES = ['planned', 'active', 'completed'] as const
export const DUE_FILTERS = ['any', 'overdue', 'due_soon'] as const
export const ACTIVITY_KINDS = [
  'created',
  'comment',
  'status',
  'priority',
  'assignee',
  'sprint',
  'edit',
  'archived',
  'restored',
] as const

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')

export const prioritySchema = z.enum(PRIORITIES)
export const issueKeySchema = z.string().regex(/^[A-Z][A-Z0-9]{1,9}-\d+$/, 'Invalid issue key')

export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  initials: z.string().max(3),
  color: z.string(),
  title: z.string(),
  isBot: z.boolean().optional(),
})

export const labelSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
})

export const subtaskSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1, 'Subtask cannot be empty').max(200),
  done: z.boolean(),
})

export const issueSchema = z.object({
  id: issueKeySchema,
  boardId: z.string(),
  title: z.string().trim().min(1, 'Title is required').max(200, 'Keep titles under 200 characters'),
  description: z.string().max(20_000),
  status: z.string(),
  priority: prioritySchema,
  assignee: z.string().nullable(),
  labels: z.array(z.string()),
  storyPoints: z.number().int().min(0).max(100).nullable(),
  dueDate: isoDate.nullable(),
  subtasks: z.array(subtaskSchema),
  order: z.number(),
  sprintId: z.string().nullable(),
  archived: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  updatedBy: z.string().nullable(),
})

export const issueChangesSchema = issueSchema
  .pick({
    title: true,
    description: true,
    status: true,
    priority: true,
    assignee: true,
    labels: true,
    storyPoints: true,
    dueDate: true,
    subtasks: true,
    order: true,
    sprintId: true,
    archived: true,
  })
  .partial()

export const columnSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  name: z.string().trim().min(1, 'Column name is required').max(40),
  category: z.enum(COLUMN_CATEGORIES),
  wipLimit: z.number().int().min(1).max(999).nullable(),
  order: z.number(),
})

export const sprintSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  name: z.string().trim().min(1).max(60),
  goal: z.string().max(500),
  startDate: isoDate,
  endDate: isoDate,
  status: z.enum(SPRINT_STATUSES),
  completedAt: z.string().nullable(),
})

export const boardSchema = z.object({
  id: z.string(),
  key: z.string().regex(/^[A-Z][A-Z0-9]{1,9}$/),
  name: z.string(),
  description: z.string(),
  color: z.string(),
  order: z.number(),
  nextIssueNumber: z.number().int().min(1),
})

export const filterStateSchema = z.object({
  assignees: z.array(z.string()),
  priorities: z.array(prioritySchema),
  labels: z.array(z.string()),
  due: z.enum(DUE_FILTERS),
})

export const filterPresetSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, 'Preset name is required').max(40),
  boardId: z.string().nullable(),
  query: z.string(),
  filters: filterStateSchema,
})

export const boardDataSchema = z.object({
  version: z.literal(1),
  boards: z.record(z.string(), boardSchema),
  columns: z.record(z.string(), columnSchema),
  issues: z.record(z.string(), issueSchema),
  sprints: z.record(z.string(), sprintSchema),
  presets: z.record(z.string(), filterPresetSchema),
  users: z.record(z.string(), userSchema),
  labels: z.record(z.string(), labelSchema),
})

export const entityPatchSchema = z.object({
  boards: z.record(z.string(), boardSchema.nullable()).optional(),
  columns: z.record(z.string(), columnSchema.nullable()).optional(),
  issues: z.record(z.string(), issueSchema.nullable()).optional(),
  sprints: z.record(z.string(), sprintSchema.nullable()).optional(),
  presets: z.record(z.string(), filterPresetSchema.nullable()).optional(),
})

export const activityItemSchema = z.object({
  id: z.string(),
  issueId: z.string(),
  kind: z.enum(ACTIVITY_KINDS),
  actorId: z.string(),
  body: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  createdAt: z.string(),
})

/* ---------- Cross-tab channel messages (validated: never trust another context) ---------- */

const presenceUserSchema = z.object({
  tabId: z.string(),
  userId: z.string(),
  name: z.string(),
  initials: z.string(),
  color: z.string(),
  boardId: z.string().nullable(),
  viewingIssueId: z.string().nullable(),
  isBot: z.boolean(),
})

export const channelMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('patch'),
    from: z.string(),
    actorId: z.string(),
    actorName: z.string(),
    patch: entityPatchSchema,
  }),
  z.object({ type: z.literal('presence'), from: z.string(), users: z.array(presenceUserSchema) }),
  z.object({ type: z.literal('hello'), from: z.string() }),
  z.object({ type: z.literal('leave'), from: z.string() }),
  z.object({ type: z.literal('activity'), from: z.string(), issueId: z.string() }),
])

/* ---------- Form schemas (FormData → typed values) ---------- */

const emptyToNull = (v: unknown) => (v === '' || v === undefined ? null : v)

export const createIssueFormSchema = z.object({
  title: z.string().trim().min(1, 'Give the issue a title').max(200, 'Keep titles under 200 characters'),
  description: z.string().max(20_000).default(''),
  status: z.string().min(1, 'Pick a status'),
  priority: prioritySchema,
  assignee: z.preprocess(emptyToNull, z.string().nullable()),
  labels: z.array(z.string()).default([]),
  storyPoints: z.preprocess(
    emptyToNull,
    z.coerce.number().int('Whole numbers only').min(0, 'Must be positive').max(100, 'Max 100 points').nullable(),
  ),
  dueDate: z.preprocess(emptyToNull, isoDate.nullable()),
  sprintId: z.preprocess(emptyToNull, z.string().nullable()),
})

export const quickAddSchema = z.object({
  title: z.string().trim().min(1, 'Type a title first').max(200, 'Keep titles under 200 characters'),
})

export const commentFormSchema = z.object({
  body: z.string().trim().min(1, 'Write something first').max(5000, 'Comments are limited to 5000 characters'),
})

export const sprintFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Name the sprint').max(60),
    goal: z.string().trim().max(500).default(''),
    startDate: isoDate,
    endDate: isoDate,
  })
  .refine((v) => v.endDate > v.startDate, { message: 'End date must be after start date', path: ['endDate'] })

export const columnNameSchema = columnSchema.shape.name
export const presetNameSchema = filterPresetSchema.shape.name

export type FieldErrors = Partial<Record<string, string>>

export function toFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_form')
    out[key] ??= issue.message
  }
  return out
}
