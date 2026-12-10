import { isOnline, networkConfig } from '../../shared/api/networkConfig'
import { BOT_USER, USERS } from '../../shared/data/seedData'
import { readJSON, STORAGE_KEYS, writeJSON } from '../../shared/lib/storage'
import { uid } from '../../shared/lib/utils'
import type { ChannelMessage, EntityPatch, PresenceUser, User } from '../../shared/types'
import { channelMessageSchema } from '../../shared/types/schemas'

const CHANNEL_NAME = 'kanban-poc:realtime'
const HEARTBEAT_MS = 2500
const PEER_TTL_MS = 8000
const REMOTE_EDIT_TTL_MS = 60_000

export interface SelfIdentity {
  tabId: string
  userId: string
  name: string
  initials: string
  color: string
}

export interface RemoteEdit {
  byId: string
  by: string
  at: number
}

export interface RealtimeSnapshot {
  self: SelfIdentity
  peers: readonly PresenceUser[]
  online: boolean
  browserOnline: boolean
  simulatedOffline: boolean
  channelSupported: boolean
  pendingCount: number
  botEnabled: boolean
  remoteEdits: Readonly<Record<string, RemoteEdit>>
  lastSyncAt: number | null
}

interface PatchMeta {
  actorId: string
  actorName: string
}
type PatchListener = (patch: EntityPatch, meta: PatchMeta) => void
type RemoteEditListener = (issueIds: readonly string[], edit: RemoteEdit) => void
type ReconnectListener = (flushedCount: number) => void

function createIdentity(user: User): SelfIdentity {
  // tabId is never persisted: duplicated tabs copy sessionStorage and must not share an id.
  return { tabId: uid('tab-'), userId: user.id, name: user.name, initials: user.initials, color: user.color }
}

function loadIdentity(): SelfIdentity {
  const storedId = readJSON(STORAGE_KEYS.identity, sessionStorage)
  const user = USERS.find((u) => u.id === storedId) ?? USERS[Math.floor(Math.random() * USERS.length)]
  writeJSON(STORAGE_KEYS.identity, user.id, sessionStorage)
  return createIdentity(user)
}

function emitter<L extends (...args: never[]) => void>() {
  const set = new Set<L>()
  return {
    add(listener: L) {
      set.add(listener)
      return () => {
        set.delete(listener)
      }
    },
    emit(...args: Parameters<L>) {
      set.forEach((l) => l(...args))
    },
  }
}

/**
 * Framework-agnostic external store: BroadcastChannel transport, presence, network status and
 * an offline outbox. React subscribes via `useSyncExternalStore(subscribe, getSnapshot)`; every
 * change produces a new immutable snapshot so concurrent renders never tear.
 */
class RealtimeSyncStore {
  private snapshot: RealtimeSnapshot
  private readonly listeners = new Set<() => void>()
  private channel: BroadcastChannel | null = null
  private connections = 0
  private readonly peerTabs = new Map<string, { users: PresenceUser[]; lastSeen: number }>()
  private outbox: Array<{ patch: EntityPatch } & PatchMeta> = []
  private inbox: Array<{ patch: EntityPatch } & PatchMeta> = []
  private presence: { boardId: string | null; viewingIssueId: string | null } = { boardId: null, viewingIssueId: null }
  private botViewingIssueId: string | null = null
  private cleanups: Array<() => void> = []

  private readonly patchEvents = emitter<PatchListener>()
  private readonly activityEvents = emitter<(issueId: string) => void>()
  private readonly remoteEditEvents = emitter<RemoteEditListener>()
  private readonly botRequestEvents = emitter<() => void>()
  private readonly reconnectEvents = emitter<ReconnectListener>()

  constructor() {
    const browserOnline = typeof navigator === 'undefined' ? true : navigator.onLine
    this.snapshot = {
      self: loadIdentity(),
      peers: [],
      online: isOnline(),
      browserOnline,
      simulatedOffline: networkConfig.get().offline,
      channelSupported: typeof BroadcastChannel !== 'undefined',
      pendingCount: 0,
      botEnabled: false,
      remoteEdits: {},
      lastSyncAt: null,
    }
  }

  /* ---------------- useSyncExternalStore contract ---------------- */

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): RealtimeSnapshot => this.snapshot

  private update(partial: Partial<RealtimeSnapshot>) {
    this.snapshot = { ...this.snapshot, ...partial }
    this.listeners.forEach((l) => l())
  }

  /* ---------------- lifecycle ---------------- */

  /** Ref-counted so StrictMode's double effect invocation is harmless. */
  connect(): () => void {
    this.connections++
    if (this.connections === 1) this.open()
    return () => {
      this.connections--
      if (this.connections === 0) this.close()
    }
  }

  private open() {
    if (this.snapshot.channelSupported) {
      this.channel = new BroadcastChannel(CHANNEL_NAME)
      this.channel.onmessage = (event: MessageEvent<unknown>) => this.handleMessage(event.data)
    }
    const onNetworkChange = () => this.syncNetworkStatus()
    window.addEventListener('online', onNetworkChange)
    window.addEventListener('offline', onNetworkChange)
    const unsubscribeConfig = networkConfig.subscribe(onNetworkChange)
    const onPageHide = () => this.post({ type: 'leave', from: this.snapshot.self.tabId })
    window.addEventListener('pagehide', onPageHide)
    const heartbeat = window.setInterval(() => {
      this.broadcastPresence()
      this.prunePeers()
    }, HEARTBEAT_MS)

    this.cleanups = [
      () => window.removeEventListener('online', onNetworkChange),
      () => window.removeEventListener('offline', onNetworkChange),
      unsubscribeConfig,
      () => window.removeEventListener('pagehide', onPageHide),
      () => window.clearInterval(heartbeat),
    ]
    this.syncNetworkStatus()
    this.post({ type: 'hello', from: this.snapshot.self.tabId })
    this.broadcastPresence()
  }

  private close() {
    this.post({ type: 'leave', from: this.snapshot.self.tabId })
    this.cleanups.forEach((fn) => fn())
    this.cleanups = []
    this.channel?.close()
    this.channel = null
  }

  /* ---------------- transport ---------------- */

  private post(message: ChannelMessage) {
    if (!this.channel || !this.snapshot.online) return
    this.channel.postMessage(message)
  }

  private handleMessage(raw: unknown) {
    const parsed = channelMessageSchema.safeParse(raw)
    if (!parsed.success) {
      console.warn('[realtime] dropped malformed message', parsed.error.issues[0])
      return
    }
    const message = parsed.data
    if (message.from === this.snapshot.self.tabId) return

    switch (message.type) {
      case 'hello':
        this.broadcastPresence()
        break
      case 'presence':
        if (!this.snapshot.online) return
        this.peerTabs.set(message.from, { users: message.users, lastSeen: Date.now() })
        this.refreshPeers()
        break
      case 'leave':
        this.peerTabs.delete(message.from)
        this.refreshPeers()
        break
      case 'patch': {
        const entry = { patch: message.patch, actorId: message.actorId, actorName: message.actorName }
        if (!this.snapshot.online) this.inbox.push(entry)
        else this.deliver(entry)
        break
      }
      case 'activity':
        if (this.snapshot.online) this.activityEvents.emit(message.issueId)
        break
    }
  }

  private deliver({ patch, actorId, actorName }: { patch: EntityPatch } & PatchMeta) {
    this.patchEvents.emit(patch, { actorId, actorName })
    this.markRemoteEdit(Object.keys(patch.issues ?? {}), { byId: actorId, by: actorName })
  }

  private syncNetworkStatus() {
    const browserOnline = navigator.onLine
    const simulatedOffline = networkConfig.get().offline
    const online = browserOnline && !simulatedOffline
    const wasOnline = this.snapshot.online
    this.update({ browserOnline, simulatedOffline, online, ...(online ? {} : { peers: [] }) })

    if (online && !wasOnline) {
      const queued = this.outbox
      const received = this.inbox
      this.outbox = []
      this.inbox = []
      queued.forEach((e) => this.post({ type: 'patch', from: this.snapshot.self.tabId, ...e }))
      received.forEach((e) => this.deliver(e))
      this.update({ pendingCount: 0, lastSyncAt: Date.now() })
      this.post({ type: 'hello', from: this.snapshot.self.tabId })
      this.broadcastPresence()
      this.reconnectEvents.emit(queued.length)
    }
    if (!online) this.peerTabs.clear()
    this.refreshPeers()
  }

  /* ---------------- presence ---------------- */

  private selfPresence(): PresenceUser[] {
    const { self, botEnabled } = this.snapshot
    const users: PresenceUser[] = [
      {
        tabId: self.tabId,
        userId: self.userId,
        name: self.name,
        initials: self.initials,
        color: self.color,
        boardId: this.presence.boardId,
        viewingIssueId: this.presence.viewingIssueId,
        isBot: false,
      },
    ]
    if (botEnabled) users.push(this.botPresence())
    return users
  }

  private botPresence(): PresenceUser {
    return {
      tabId: `${this.snapshot.self.tabId}:bot`,
      userId: BOT_USER.id,
      name: BOT_USER.name,
      initials: BOT_USER.initials,
      color: BOT_USER.color,
      boardId: this.presence.boardId,
      viewingIssueId: this.botViewingIssueId,
      isBot: true,
    }
  }

  private broadcastPresence() {
    this.post({ type: 'presence', from: this.snapshot.self.tabId, users: this.selfPresence() })
  }

  private prunePeers() {
    const cutoff = Date.now() - PEER_TTL_MS
    let removed = false
    for (const [tabId, entry] of this.peerTabs) {
      if (entry.lastSeen < cutoff) {
        this.peerTabs.delete(tabId)
        removed = true
      }
    }
    if (removed) this.refreshPeers()
  }

  private refreshPeers() {
    const peers: PresenceUser[] = []
    if (this.snapshot.online) {
      for (const entry of this.peerTabs.values()) peers.push(...entry.users)
    }
    if (this.snapshot.botEnabled) peers.push(this.botPresence())
    const key = (list: readonly PresenceUser[]) =>
      list.map((p) => `${p.tabId}|${p.userId}|${p.boardId}|${p.viewingIssueId}`).join(',')
    if (key(peers) !== key(this.snapshot.peers)) this.update({ peers })
  }

  setPresence(partial: Partial<{ boardId: string | null; viewingIssueId: string | null }>) {
    const next = { ...this.presence, ...partial }
    if (next.boardId === this.presence.boardId && next.viewingIssueId === this.presence.viewingIssueId) return
    this.presence = next
    this.broadcastPresence()
  }

  setIdentity(user: User) {
    const self = { ...createIdentity(user), tabId: this.snapshot.self.tabId }
    writeJSON(STORAGE_KEYS.identity, user.id, sessionStorage)
    this.update({ self })
    this.broadcastPresence()
  }

  /* ---------------- collaborator bot ---------------- */

  setBotEnabled(botEnabled: boolean) {
    this.update({ botEnabled })
    this.refreshPeers()
    this.broadcastPresence()
  }

  setBotViewing(issueId: string | null) {
    this.botViewingIssueId = issueId
    this.refreshPeers()
    this.broadcastPresence()
  }

  requestBotEdit() {
    this.botRequestEvents.emit()
  }

  /* ---------------- data sync ---------------- */

  publishPatch(patch: EntityPatch, actor: PatchMeta) {
    if (!this.snapshot.channelSupported) return
    if (this.snapshot.online) {
      this.post({ type: 'patch', from: this.snapshot.self.tabId, patch, ...actor })
    } else {
      this.outbox.push({ patch, ...actor })
      this.update({ pendingCount: this.outbox.length })
    }
  }

  publishActivity(issueId: string) {
    this.post({ type: 'activity', from: this.snapshot.self.tabId, issueId })
  }

  markRemoteEdit(issueIds: readonly string[], edit: Omit<RemoteEdit, 'at'>) {
    if (issueIds.length === 0) return
    const at = Date.now()
    const remoteEdits: Record<string, RemoteEdit> = {}
    for (const [id, value] of Object.entries(this.snapshot.remoteEdits)) {
      if (at - value.at < REMOTE_EDIT_TTL_MS) remoteEdits[id] = value
    }
    const full = { ...edit, at }
    for (const id of issueIds) remoteEdits[id] = full
    this.update({ remoteEdits })
    this.remoteEditEvents.emit(issueIds, full)
  }

  onPatch = (listener: PatchListener) => this.patchEvents.add(listener)
  onActivity = (listener: (issueId: string) => void) => this.activityEvents.add(listener)
  onRemoteEdit = (listener: RemoteEditListener) => this.remoteEditEvents.add(listener)
  onBotRequest = (listener: () => void) => this.botRequestEvents.add(listener)
  onReconnect = (listener: ReconnectListener) => this.reconnectEvents.add(listener)
}

export const realtimeStore = new RealtimeSyncStore()
