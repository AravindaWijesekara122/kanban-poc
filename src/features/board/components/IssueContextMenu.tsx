import { Archive, ArchiveArrowUp, Copy, ExternalLink, Trash } from 'lucide-react'
import { Menu, type MenuEntry } from '../../../shared/components/Menu'
import { PRIORITY_META } from '../../../shared/lib/priority'
import { useConfirm, useToast } from '../../../shared/hooks/useFeedback'
import { PRIORITIES } from '../../../shared/types/schemas'
import type { Issue } from '../../../shared/types'
import { useIssueActions } from '../../issues/actions'
import { useActiveBoard, useOptimisticIssues, useUIActions } from '../context/hooks'
import { edgeOrder } from '../context/selectors'

interface IssueContextMenuProps {
  issue: Issue
  at: { x: number; y: number }
  onClose: () => void
}

export function IssueContextMenu({ issue, at, onClose }: IssueContextMenuProps) {
  const { columns } = useActiveBoard()
  const { issues } = useOptimisticIssues()
  const actions = useIssueActions()
  const { openIssue } = useUIActions()
  const confirm = useConfirm()
  const { toast } = useToast()

  const remove = async () => {
    const ok = await confirm({
      title: `Delete ${issue.id} permanently?`,
      message: `“${issue.title}” will be deleted for everyone. Archive it instead if you might need it later.`,
      confirmLabel: 'Delete issue',
      tone: 'danger',
    })
    if (ok) actions.deleteIssue(issue)
  }

  const entries: MenuEntry[] = [
    { id: 'open', label: 'Open issue', icon: ExternalLink, hint: '↵', onSelect: () => openIssue(issue.id) },
    {
      id: 'copy',
      label: 'Copy issue key',
      icon: Copy,
      onSelect: () => {
        void navigator.clipboard?.writeText(issue.id)
        toast({ title: `Copied ${issue.id}`, duration: 2000 })
      },
    },
    { type: 'heading', id: 'h-status', label: 'Move to' },
    ...columns.map<MenuEntry>((c) => ({
      id: `status-${c.id}`,
      label: c.name,
      checked: issue.status === c.id,
      onSelect: () => {
        if (c.id !== issue.status) actions.moveIssue(issue, c.id, edgeOrder(issues, c.id, 'top', issue.id))
      },
    })),
    { type: 'heading', id: 'h-priority', label: 'Priority' },
    ...PRIORITIES.map<MenuEntry>((p) => ({
      id: `priority-${p}`,
      label: PRIORITY_META[p].label,
      icon: PRIORITY_META[p].icon,
      checked: issue.priority === p,
      onSelect: () => {
        if (p !== issue.priority) actions.updateIssue(issue, { priority: p })
      },
    })),
    { type: 'separator', id: 'sep' },
    issue.archived
      ? { id: 'restore', label: 'Restore from archive', icon: ArchiveArrowUp, onSelect: () => actions.setArchived(issue, false) }
      : { id: 'archive', label: 'Archive', icon: Archive, onSelect: () => actions.setArchived(issue, true) },
    { id: 'delete', label: 'Delete permanently…', icon: Trash, danger: true, onSelect: () => void remove() },
  ]

  return <Menu anchor={{ type: 'point', x: at.x, y: at.y }} entries={entries} onClose={onClose} label={`${issue.id} actions`} />
}
