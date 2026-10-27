'use client'

import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { DailyBars } from '@/components/ActivityChart'
import {
  Empty,
  ErrorText,
  Loading,
  Panel,
  PixelAvatar,
  RoleList,
  RowButton,
  StatTile,
  StatusBadge,
  formatNumber,
  guildName,
  logValue,
  statusOf,
  timeAgo,
} from '@/components/retro'
import { api } from '@/lib/api'
import { REFRESH_MS, useUsers } from '@/lib/queries'
import { AiSummary } from '@/components/AiSummary'

/* eslint-disable @typescript-eslint/no-explicit-any */

/** User scope: a member list with search, and the selected member's guilds, activity and changes. */
export function UsersView({
  selectedId,
  onSelect,
}: {
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const users = useUsers()
  const [query, setQuery] = useState('')

  if (users.isPending) return <Loading />
  if (users.error) return <ErrorText error={users.error} />

  const all: any[] = [...(users.data ?? [])].sort((a, b) => a.username.localeCompare(b.username))
  const needle = query.trim().toLowerCase()
  const shown = needle
    ? all.filter((u) => `${u.username} ${u.tag}`.toLowerCase().includes(needle))
    : all
  const current = selectedId ?? all[0]?.id ?? null

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <Panel title={`Members (${all.length})`} className="self-start">
        <div className="nes-field mb-4">
          <label htmlFor="user-search" className="sr-only">
            Search members
          </label>
          <input
            id="user-search"
            type="search"
            className="nes-input is-dark font-terminal text-xl"
            placeholder="Search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {shown.length === 0 ? (
          <Empty>Nobody matches.</Empty>
        ) : (
          <ul className="scrollbox flex max-h-[36rem] flex-col gap-1 pr-1">
            {shown.map((user) => (
              <li key={user.id}>
                <RowButton selected={user.id === current} onClick={() => onSelect(user.id)}>
                  <PixelAvatar user={user} size={32} />
                  <span className="min-w-0 flex-1 truncate">{user.username}</span>
                  <StatusBadge status={statusOf(user)} compact />
                </RowButton>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {current ? <UserDetail userId={current} /> : <Empty>No members tracked yet.</Empty>}
    </div>
  )
}

function UserDetail({ userId }: { userId: string }) {
  const user = useQuery({
    queryKey: ['user', userId],
    queryFn: () => api.getUser(userId),
    refetchInterval: REFRESH_MS,
  })
  const activity = useQuery({
    queryKey: ['user-activity', userId, 7],
    queryFn: () => api.getUserActivity(userId, 7),
    refetchInterval: REFRESH_MS,
  })

  if (user.isPending) return <Loading />
  if (user.error) return <ErrorText error={user.error} />

  const u = user.data
  const memberships: any[] = u.userGuilds ?? []
  const messages: any[] = activity.data?.messages ?? []
  const voice: any[] = activity.data?.voiceStates ?? []
  const logs: any[] = (activity.data?.logs ?? []).slice(0, 12)

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <div className="nes-container is-dark flex flex-wrap items-center gap-5">
        <PixelAvatar user={u} size={72} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 className="truncate text-base sm:text-lg">{u.username}</h2>
          <span className="break-all text-nes-muted">
            {u.tag} · id {u.id} · first seen {timeAgo(u.createdAt)}
          </span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <StatusBadge status={statusOf(u)} />
            {u.customStatus?.text && <span>&quot;{u.customStatus.text}&quot;</span>}
            {(u.activities ?? []).map((a: any) => (
              <span key={a.name} className="text-nes-primary">
                &gt; {a.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Messages" value={formatNumber(u.stats?.messageCount ?? 0)} hint="all time" />
        <StatTile label="Last 7 days" value={formatNumber(messages.length)} hint="messages" />
        <StatTile label="Voice" value={formatNumber(voice.length)} hint="events, last 7 days" />
        <StatTile label="Guilds" value={memberships.length} hint="shared with the bot" />
      </div>

      <Panel title="Activity, last 7 days">
        {activity.isPending ? (
          <Loading />
        ) : activity.error ? (
          <ErrorText error={activity.error} />
        ) : (
          <div className="grid gap-8 md:grid-cols-2">
            <DailyBars
              title="Messages"
              unit="messages"
              color="#209cee"
              timestamps={messages.map((m) => m.timestamp)}
            />
            <DailyBars
              title="Voice"
              unit="events"
              color="#92cc41"
              timestamps={voice.map((v) => v.timestamp)}
            />
          </div>
        )}
      </Panel>

      <div className="grid gap-10 xl:grid-cols-2">
        <Panel title="Guilds and roles">
          {memberships.length === 0 ? (
            <Empty>Not in any guild the bot sees.</Empty>
          ) : (
            <ul className="flex flex-col gap-5">
              {memberships.map((m) => (
                <li key={m.guildId} className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-nes-primary">{guildName(m.guild ?? m)}</span>
                    <span className="text-lg text-nes-muted">
                      joined {new Date(m.joinedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <RoleList roles={m.roles} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {memberships[0] && (
          <div className="xl:col-span-2">
            <AiSummary guildId={memberships[0].guildId} userId={userId} guildLabel={guildName(memberships[0].guild ?? memberships[0])} />
          </div>
        )}

        <Panel title="Recent changes">
          {logs.length === 0 ? (
            <Empty>No changes in the last 7 days.</Empty>
          ) : (
            <ul className="scrollbox flex max-h-80 flex-col gap-2 pr-1">
              {logs.map((log) => (
                <li key={log.id} className="flex flex-col border-l-4 border-nes-line pl-3">
                  <span>
                    <span className="text-nes-warning">{log.field}</span>{' '}
                    <span className="text-nes-muted">{logValue(log.oldValue)}</span> &rarr;{' '}
                    {logValue(log.newValue)}
                  </span>
                  <span className="text-lg text-nes-muted">{timeAgo(log.timestamp)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}
