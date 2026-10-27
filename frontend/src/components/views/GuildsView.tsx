'use client'

import { useQuery } from '@tanstack/react-query'
import {
  Empty,
  ErrorText,
  Loading,
  Meter,
  Panel,
  PixelAvatar,
  RoleList,
  StatTile,
  StatusBadge,
  formatNumber,
  guildName,
  realRoles,
  statusOf,
} from '@/components/retro'
import { api } from '@/lib/api'
import { REFRESH_MS, useGuilds } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { AiSummary } from '@/components/AiSummary'
import { RhythmCharts, VoicePanel } from '@/components/RhythmCharts'

/* eslint-disable @typescript-eslint/no-explicit-any */

const STATUS_ORDER = { online: 0, idle: 1, dnd: 2, offline: 3 }

/** Guild scope: message stats, channel stats, members, channels and roles of one guild. */
export function GuildsView({
  selectedId,
  onSelect,
  onOpenUser,
}: {
  selectedId: string | null
  onSelect: (id: string) => void
  onOpenUser: (id: string) => void
}) {
  const guilds = useGuilds()

  if (guilds.isPending) return <Loading />
  if (guilds.error) return <ErrorText error={guilds.error} />

  const list: any[] = guilds.data ?? []
  if (list.length === 0) return <Empty>The bot is not in any guild.</Empty>
  const current = selectedId ?? list[0].id

  return (
    <div className="flex flex-col gap-8">
      {list.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Guild">
          {list.map((guild) => (
            <button
              key={guild.id}
              type="button"
              className={cn('nes-btn', guild.id === current && 'is-primary')}
              aria-pressed={guild.id === current}
              onClick={() => onSelect(guild.id)}
            >
              {guildName(guild)}
            </button>
          ))}
        </div>
      )}
      <GuildDetail guildId={current} onOpenUser={onOpenUser} />
    </div>
  )
}

function GuildDetail({
  guildId,
  onOpenUser,
}: {
  guildId: string
  onOpenUser: (id: string) => void
}) {
  const guild = useQuery({
    queryKey: ['guild', guildId],
    queryFn: () => api.getGuild(guildId),
    refetchInterval: REFRESH_MS,
  })

  if (guild.isPending) return <Loading />
  if (guild.error) return <ErrorText error={guild.error} />

  const g = guild.data
  const stats = g.stats ?? {}
  const textChannels: any[] = g.textChannels ?? []
  const voiceChannels: any[] = g.voiceChannels ?? []
  const channelNames = new Map(textChannels.map((c) => [c.id, c.name]))
  const channels: any[] = (stats.channelStats ?? []).slice(0, 8)
  const topChannel = channels[0]?.messageCount ?? 0
  const members: any[] = [...(g.userGuilds ?? [])].sort(
    (a, b) =>
      STATUS_ORDER[statusOf(a.user)] - STATUS_ORDER[statusOf(b.user)] ||
      a.user.username.localeCompare(b.user.username),
  )

  return (
    <div className="flex flex-col gap-10">
      <div className="nes-container is-dark flex flex-col gap-2">
        <h2 className="text-base sm:text-lg">{guildName(g)}</h2>
        {g.description?.value && <p className="text-nes-muted">{g.description.value}</p>}
        <span className="text-lg text-nes-muted">
          {textChannels.length} text · {voiceChannels.length} voice · {realRoles(g.roles).length}{' '}
          roles · tracked since {new Date(g.createdAt).toLocaleDateString()}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatTile label="Members" value={formatNumber(g._count?.userGuilds ?? 0)} />
        <StatTile label="Last 24 h" value={formatNumber(stats.dailyMessages ?? 0)} hint="messages" />
        <StatTile label="Last 7 days" value={formatNumber(stats.weeklyMessages ?? 0)} hint="messages" />
        <StatTile label="All time" value={formatNumber(stats.totalMessages ?? 0)} hint="messages" />
        <StatTile
          label="In voice"
          value={formatNumber(stats.activeVoiceUsers ?? 0)}
          hint="active states, 24 h"
          tone="success"
        />
      </div>

      <div className="grid gap-10 xl:grid-cols-2">
        <Panel title="Top text channels">
          {channels.length === 0 ? (
            <Empty>No messages archived yet.</Empty>
          ) : (
            <ul className="flex flex-col gap-3">
              {channels.map((c) => (
                <li key={c.channelId} className="grid grid-cols-[minmax(0,10rem)_1fr_4rem] items-center gap-3">
                  <span className="truncate"># {channelNames.get(c.channelId) ?? c.channelId}</span>
                  <Meter value={c.messageCount} max={topChannel} label={`${c.messageCount} messages`} />
                  <span className="text-right">{formatNumber(c.messageCount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <VoicePanel guildId={g.id} />

        <Panel title="Channels">
          <div className="grid gap-6 sm:grid-cols-2">
            <ChannelList title="Text" prefix="#" channels={textChannels} />
            <ChannelList title="Voice" prefix=">" channels={voiceChannels} />
          </div>
        </Panel>
      </div>

      <Panel title="Activity rhythm, last 14 days">
        <RhythmCharts guildId={g.id} />
      </Panel>

      <AiSummary guildId={g.id} />

      <Panel title={`Members (${members.length})`}>
        {/* p-1: NES.css draws the table border outside the box, which would trigger the scrollbar. */}
        <div className="overflow-x-auto p-1">
          <table className="nes-table is-bordered is-dark w-full text-left [&_td]:align-middle">
            <thead>
              <tr>
                <th>Member</th>
                <th>Status</th>
                <th>Roles</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.userId}>
                  <td>
                    <button
                      type="button"
                      onClick={() => onOpenUser(m.userId)}
                      className="flex items-center gap-3 font-terminal text-xl hover:text-nes-primary"
                    >
                      <PixelAvatar user={m.user} size={28} />
                      {m.user.username}
                    </button>
                  </td>
                  <td>
                    <StatusBadge status={statusOf(m.user)} />
                  </td>
                  <td>
                    <RoleList roles={m.roles} />
                  </td>
                  <td className="whitespace-nowrap">{new Date(m.joinedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Roles">
        <RoleList roles={g.roles} />
      </Panel>
    </div>
  )
}

function ChannelList({
  title,
  prefix,
  channels,
}: {
  title: string
  prefix: string
  channels: any[]
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xs text-nes-muted">{title}</h3>
      {channels.length === 0 ? (
        <Empty>none</Empty>
      ) : (
        <ul className="scrollbox flex max-h-64 flex-col pr-1">
          {channels.map((c) => (
            <li key={c.id} className="truncate">
              <span className="text-nes-muted">{prefix}</span> {c.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
