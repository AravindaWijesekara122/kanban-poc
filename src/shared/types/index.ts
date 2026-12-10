import type { z } from 'zod'
import type {
  activityItemSchema,
  boardDataSchema,
  boardSchema,
  channelMessageSchema,
  columnSchema,
  entityPatchSchema,
  filterPresetSchema,
  filterStateSchema,
  issueChangesSchema,
  issueSchema,
  labelSchema,
  prioritySchema,
  sprintSchema,
  subtaskSchema,
  userSchema,
} from './schemas'

export type Priority = z.infer<typeof prioritySchema>
export type User = z.infer<typeof userSchema>
export type Label = z.infer<typeof labelSchema>
export type Subtask = z.infer<typeof subtaskSchema>
export type Issue = z.infer<typeof issueSchema>
export type IssueChanges = z.infer<typeof issueChangesSchema>
export type Column = z.infer<typeof columnSchema>
export type ColumnCategory = Column['category']
export type Sprint = z.infer<typeof sprintSchema>
export type Board = z.infer<typeof boardSchema>
export type FilterState = z.infer<typeof filterStateSchema>
export type DueFilter = FilterState['due']
export type FilterPreset = z.infer<typeof filterPresetSchema>
export type BoardData = z.infer<typeof boardDataSchema>
export type EntityPatch = z.infer<typeof entityPatchSchema>
export type ActivityItem = z.infer<typeof activityItemSchema>
export type ActivityKind = ActivityItem['kind']
export type ChannelMessage = z.infer<typeof channelMessageSchema>
export type PresenceUser = Extract<ChannelMessage, { type: 'presence' }>['users'][number]

export type View = 'kanban' | 'list'
export type Mode = 'sprint' | 'backlog'
export type Theme = 'light' | 'dark'

export const EMPTY_FILTERS: FilterState = { assignees: [], priorities: [], labels: [], due: 'any' }

/** Special assignee token meaning "the current tab's user"; resolved at filter time. */
export const ME = '@me'
