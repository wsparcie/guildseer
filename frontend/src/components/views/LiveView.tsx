'use client'

import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  Empty,
  ErrorText,
  Loading,
  Panel,
  PixelAvatar,
  RowButton,
  StatusBadge,
  guildName,
  statusOf,
  timeAgo,
} from '@/components/retro'
import { api } from '@/lib/api'
import { LIVE_REFRESH_MS, useGuilds, useUsers } from '@/lib/queries'
import { cn } from '@/lib/utils'

/* eslint-disable @typescript-eslint/no-explicit-any */

const clock = (value: string) =>
  new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })

/** Live changes: who is online, presence changes in the last minute, voice and recent messages. */
export function LiveView({ onOpenUser }: { onOpenUser: (id: string) => void }) {
  const users = useUsers()
  const guilds = useGuilds()
  const [pickedGuild, setPickedGuild] = useState<string | null>(null)
  const changes = useQuery({
    queryKey: ['live-users'],
    queryFn: api.getLiveUsers,
    refetchInterval: LIVE_REFRESH_MS,
  })

  const guildList: any[] = guilds.data ?? []
  const guildId = pickedGuild ?? guildList[0]?.id ?? null
  const live = useQuery({
    queryKey: ['live-guild', guildId],
    queryFn: () => api.getLiveGuild(guildId!),
    enabled: guildId !== null,
    refetchInterval: LIVE_REFRESH_MS,
  })

  const online: any[] = (users.data ?? [])
    .filter((u: any) => statusOf(u) !== 'offline')
    .sort((a: any, b: any) => a.username.localeCompare(b.username))

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="flex items-center gap-3">
          <span className="inline-block size-3 animate-pulse bg-nes-error" aria-hidden />
          <span className="font-pixel text-xs text-nes-error">LIVE</span>
          <span className="text-nes-muted">
            refreshes every {LIVE_REFRESH_MS / 1000} s
            {live.dataUpdatedAt > 0 && `, last at ${clock(new Date(live.dataUpdatedAt).toISOString())}`}
          </span>
        </p>
        {guildList.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Guild">
            {guildList.map((guild) => (
              <button
                key={guild.id}
                type="button"
                className={cn('nes-btn', guild.id === guildId && 'is-primary')}
                aria-pressed={guild.id === guildId}
                onClick={() => setPickedGuild(guild.id)}
              >
                {guildName(guild)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <Panel title={`Online now (${online.length})`}>
          {users.isPending ? (
            <Loading />
          ) : users.error ? (
            <ErrorText error={users.error} />
          ) : online.length === 0 ? (
            <Empty>Nobody is online.</Empty>
          ) : (
            <ul className="scrollbox flex max-h-96 flex-col gap-1 pr-1">
              {online.map((user) => (
                <li key={user.id}>
                  <RowButton onClick={() => onOpenUser(user.id)}>
                    <PixelAvatar user={user} size={32} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate">{user.username}</span>
                      {user.activities?.[0]?.name && (
                        <span className="truncate text-lg text-nes-primary">
                          &gt; {user.activities[0].name}
                        </span>
                      )}
                    </span>
                    <StatusBadge status={statusOf(user)} />
                  </RowButton>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Changed in the last minute">
          {changes.isPending ? (
            <Loading />
          ) : changes.error ? (
            <ErrorText error={changes.error} />
          ) : (changes.data ?? []).length === 0 ? (
            <Empty>No presence or profile changes in the last minute.</Empty>
          ) : (
            <ul className="scrollbox flex max-h-96 flex-col gap-1 pr-1">
              {(changes.data as any[]).map((user) => (
                <li key={user.id}>
                  <RowButton onClick={() => onOpenUser(user.id)}>
                    <PixelAvatar user={user} size={32} />
                    <span className="min-w-0 flex-1 truncate">{user.username}</span>
                    <StatusBadge status={statusOf(user)} compact />
                    <span className="text-lg text-nes-muted">{timeAgo(user.updatedAt)}</span>
                  </RowButton>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="In voice">
          {live.isPending ? (
            <Loading />
          ) : live.error ? (
            <ErrorText error={live.error} />
          ) : (
            <VoiceList states={live.data?.activeUsers ?? []} onOpenUser={onOpenUser} />
          )}
        </Panel>

        <Panel title="Messages, last 5 min">
          {live.isPending ? (
            <Loading />
          ) : live.error ? (
            <ErrorText error={live.error} />
          ) : (
            <MessageFeed messages={live.data?.recentMessages ?? []} guild={live.data?.guild} />
          )}
        </Panel>
      </div>
    </div>
  )
}

function VoiceList({
  states,
  onOpenUser,
}: {
  states: any[]
  onOpenUser: (id: string) => void
}) {
  // Every voice update is a row; keep the newest one per user.
  const latest = new Map<string, any>()
  for (const state of states) {
    const seen = latest.get(state.userId)
    if (!seen || new Date(state.timestamp) > new Date(seen.timestamp)) latest.set(state.userId, state)
  }
  const list = [...latest.values()]
  if (list.length === 0) return <Empty>Nobody is in a voice channel.</Empty>

  return (
    <ul className="flex flex-col gap-1">
      {list.map((state) => (
        <li key={state.userId}>
          <RowButton onClick={() => onOpenUser(state.userId)}>
            <PixelAvatar user={state.user} size={32} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{state.user?.username ?? state.userId}</span>
              <span className="truncate text-lg text-nes-muted">&gt; {state.channelName ?? 'voice'}</span>
            </span>
            <span className="flex flex-wrap justify-end gap-1 text-lg">
              {state.isMuted && <Flag tone="text-nes-warning">MUTE</Flag>}
              {state.isDeafened && <Flag tone="text-nes-error">DEAF</Flag>}
              {state.hasCamera && <Flag tone="text-nes-primary">CAM</Flag>}
              {state.isStreaming && <Flag tone="text-nes-success">LIVE</Flag>}
            </span>
          </RowButton>
        </li>
      ))}
    </ul>
  )
}

function Flag({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={cn('border-2 border-current px-1 leading-tight', tone)}>{children}</span>
}

function MessageFeed({ messages, guild }: { messages: any[]; guild: any }) {
  if (messages.length === 0) return <Empty>No messages in the last 5 minutes.</Empty>
  const channelNames = new Map<string, string>(
    (guild?.textChannels ?? []).map((c: any) => [c.id, c.name]),
  )

  return (
    <ol className="scrollbox flex max-h-96 flex-col gap-3 pr-1">
      {messages.map((m) => (
        <li key={m.id} className="flex gap-3">
          <PixelAvatar user={m.user} size={32} />
          <div className="flex min-w-0 flex-col">
            <span className="text-lg">
              <span className="text-nes-primary">{m.user?.username ?? m.userId}</span>{' '}
              <span className="text-nes-muted">
                in #{channelNames.get(m.channelId) ?? m.channelId} at {clock(m.timestamp)}
              </span>
            </span>
            <p className="break-words">
              {m.content || (m.hasMedia ? '' : <span className="text-nes-muted">(empty)</span>)}
              {m.hasMedia && <span className="text-nes-warning"> [{m.media?.name ?? 'attachment'}]</span>}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
