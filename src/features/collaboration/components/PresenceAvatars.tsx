import { Bot, UserRound } from 'lucide-react'
import { useRef, useState } from 'react'
import { Avatar } from '../../../shared/components/Avatar'
import { Menu, type MenuEntry } from '../../../shared/components/Menu'
import { USERS } from '../../../shared/data/seedData'
import { cn } from '../../../shared/lib/utils'
import { useBoardData } from '../../board/context/hooks'
import { realtimeStore } from '../realtimeStore'
import { useRealtime } from '../useRealtime'

const MAX_VISIBLE = 4

/** Live avatar stack of everyone (other tabs + the bot) currently on this board. */
export function PresenceAvatars({ boardId }: { boardId: string }) {
  const { self, peers, online, botEnabled } = useRealtime()
  const { issues } = useBoardData()
  const [menuOpen, setMenuOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  const here = peers.filter((p) => p.boardId === boardId || p.isBot)
  const elsewhere = peers.length - here.length
  const visible = here.slice(0, MAX_VISIBLE)
  const overflow = here.length - visible.length

  const describe = (name: string, viewing: string | null) =>
    viewing && issues[viewing] ? `${name} — viewing ${viewing}` : `${name} — on this board`

  const entries: MenuEntry[] = [
    { type: 'heading', id: 'h', label: 'Act as (this tab)' },
    ...USERS.map<MenuEntry>((u) => ({
      id: u.id,
      label: u.name,
      checked: u.id === self.userId,
      onSelect: () => realtimeStore.setIdentity(u),
    })),
    { type: 'separator', id: 's' },
    {
      id: 'bot',
      label: botEnabled ? 'Remove collaborator bot' : 'Invite collaborator bot',
      icon: Bot,
      onSelect: () => realtimeStore.setBotEnabled(!botEnabled),
    },
  ]

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center -space-x-1.5" role="group" aria-label={`${here.length + 1} people on this board`}>
        {visible.map((p) => (
          <span key={p.tabId} title={describe(p.name, p.viewingIssueId)} className="relative">
            <Avatar person={p} size="lg" className="ring-2 ring-surface" />
            <span className="sr-only">{describe(p.name, p.viewingIssueId)}</span>
          </span>
        ))}
        {overflow > 0 && (
          <span className="grid size-8 place-items-center rounded-full bg-surface-3 text-[11px] font-medium text-fg-muted ring-2 ring-surface">
            +{overflow}
          </span>
        )}
        <button
          ref={trigger}
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`You are ${self.name}${online ? '' : ' (offline)'}. Presence options`}
          title={`You (${self.name}) — click to switch identity or invite the bot`}
          className="relative rounded-full ring-2 ring-surface outline-offset-2"
        >
          <Avatar person={self} size="lg" decorative className="outline-2 outline-offset-1 outline-accent/60" />
          <span
            aria-hidden
            className={cn('absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-surface', online ? 'bg-success' : 'bg-fg-subtle')}
          />
        </button>
      </div>
      {here.length === 0 && (
        <button type="button" className="btn btn-ghost btn-sm hidden xl:inline-flex" onClick={() => realtimeStore.setBotEnabled(true)}>
          <Bot className="size-3.5" aria-hidden />
          Invite bot
        </button>
      )}
      {elsewhere > 0 && (
        <span className="hidden items-center gap-1 text-[11px] text-fg-subtle 2xl:inline-flex">
          <UserRound className="size-3" aria-hidden />
          {elsewhere} on other boards
        </span>
      )}
      {menuOpen && (
        <Menu anchor={{ type: 'element', ref: trigger }} placement="bottom-end" label="Presence options" entries={entries} onClose={() => setMenuOpen(false)} />
      )}
    </div>
  )
}
