'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Avatar,
  Empty,
  ErrorText,
  Loading,
  Meter,
  Panel,
  RoleList,
  StatTile,
  StatusBadge,
  formatNumber,
  guildName,
  realRoles,
  statusOf,
} from '@/components/ui'
import { api } from '@/lib/api'
import type { GuildSettings } from '@/lib/api'
import { useLiveActivity } from '@/lib/useLiveActivity'
import { REFRESH_MS, useGuilds } from '@/lib/queries'
import { AiSummary } from '@/components/AiSummary'
import {
  RhythmCharts,
  VoicePanel,
  MemberGrowth,
  ActivityHeatmap,
  LongTermTrend,
} from '@/components/RhythmCharts'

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
              className="btn"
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
  const me = useQuery({ queryKey: ['me'], queryFn: api.getMe })
  // Settings, export and delete need full admin access to this guild.
  const isAdmin = me.data?.adminGuilds?.includes(guildId) ?? false
  const live = useLiveActivity(guildId)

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
    <div className="flex flex-col gap-8">
      <div className="panel flex flex-col gap-1.5">
        <h2 className="text-xl">{guildName(g)}</h2>
        {g.description?.value && <p className="text-fg-muted">{g.description.value}</p>}
        <span className="text-sm text-fg-muted">
          {textChannels.length} text · {voiceChannels.length} voice · {realRoles(g.roles).length}{' '}
          roles · tracked since {new Date(g.createdAt).toLocaleDateString()}
        </span>
      </div>

      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span
          className={`live-dot ${live.connected ? '' : 'opacity-40'}`}
          aria-hidden
        />
        <span className="eyebrow text-crimson">
          {live.connected ? 'Live' : 'Live · connecting'}
        </span>
        {live.data && (
          <span className="text-fg-muted">
            {formatNumber(live.data.messages)} messages today ·{' '}
            {formatNumber(live.data.activeMembers)} active ·{' '}
            {formatNumber(live.data.joinsToday)} joined /{' '}
            {formatNumber(live.data.leavesToday)} left
          </span>
        )}
      </p>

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

      <div className="grid gap-8 xl:grid-cols-2">
        <Panel title="Top text channels">
          {channels.length === 0 ? (
            <Empty>No messages archived yet.</Empty>
          ) : (
            <ul className="flex flex-col gap-3">
              {channels.map((c) => (
                <li key={c.channelId} className="grid grid-cols-[minmax(0,10rem)_1fr_4rem] items-center gap-3">
                  <span className="truncate">
                    <span className="text-fg-faint">#</span> {channelNames.get(c.channelId) ?? c.channelId}
                  </span>
                  <Meter value={c.messageCount} max={topChannel} label={`${c.messageCount} messages`} />
                  <span className="text-right tabular-nums">{formatNumber(c.messageCount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <VoicePanel guildId={g.id} />
      </div>

      <Panel title="Activity rhythm, last 14 days">
        <RhythmCharts guildId={g.id} />
      </Panel>

      <Panel title="Activity heatmap, last 14 days">
        <ActivityHeatmap guildId={g.id} />
      </Panel>

      <Panel title="Long-term trend">
        <LongTermTrend guildId={g.id} />
      </Panel>

      <MemberGrowth guildId={g.id} />

      <AiSummary guildId={g.id} />

      <Panel title={`Members (${members.length})`}>
        <div className="-mx-3 overflow-x-auto">
          <table className="data-table">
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
                      className="flex items-center gap-3 text-left hover:text-lamp"
                    >
                      <Avatar user={m.user} size={26} />
                      {m.user.username}
                    </button>
                  </td>
                  <td className="whitespace-nowrap">
                    <StatusBadge status={statusOf(m.user)} />
                  </td>
                  <td>
                    <RoleList roles={m.roles} />
                  </td>
                  <td className="whitespace-nowrap text-sm text-fg-muted">
                    {new Date(m.joinedAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-8 xl:grid-cols-2">
        <Panel title="Channels">
          <div className="grid gap-6 sm:grid-cols-2">
            <ChannelList title="Text" prefix="#" channels={textChannels} />
            <ChannelList title="Voice" channels={voiceChannels} />
          </div>
        </Panel>

        <Panel title="Roles">
          <RoleList roles={g.roles} />
        </Panel>
      </div>

      {isAdmin && (
        <GuildSettingsPanel guildId={g.id} channels={textChannels} />
      )}

      {isAdmin && <GuildData guildId={g.id} guildLabel={guildName(g)} />}
    </div>
  )
}

/** Per-guild settings (the web equivalent of /config). */
function GuildSettingsPanel({
  guildId,
  channels,
}: {
  guildId: string
  channels: any[]
}) {
  const qc = useQueryClient()
  const settings = useQuery({
    queryKey: ['guild-settings', guildId],
    queryFn: () => api.getGuildSettings(guildId),
  })
  const [draft, setDraft] = useState<GuildSettings | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    if (settings.data) setDraft(settings.data)
  }, [settings.data])

  const save = useMutation({
    mutationFn: (patch: Partial<GuildSettings>) =>
      api.updateGuildSettings(guildId, patch),
    onSuccess: (data) => {
      setDraft(data)
      setStatus('Saved')
      qc.invalidateQueries({ queryKey: ['guild-settings', guildId] })
    },
    onError: (e) => setStatus(e instanceof Error ? e.message : 'Could not save'),
  })

  if (settings.isPending || !draft) return <Loading />
  if (settings.error) return <ErrorText error={settings.error} />

  function set<K extends keyof GuildSettings>(key: K, value: GuildSettings[K]) {
    setDraft({ ...draft, [key]: value } as GuildSettings)
  }
  function toggleChannel(id: string) {
    set(
      'excludedChannelIds',
      draft!.excludedChannelIds.includes(id)
        ? draft!.excludedChannelIds.filter((c) => c !== id)
        : [...draft!.excludedChannelIds, id],
    )
  }

  return (
    <Panel title="Settings">
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          setStatus(null)
          save.mutate({
            language: draft.language,
            tone: draft.tone,
            aiEnabled: draft.aiEnabled,
            storeContent: draft.storeContent,
            retentionDays: draft.retentionDays,
            skipNsfw: draft.skipNsfw,
            excludedChannelIds: draft.excludedChannelIds,
          })
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="eyebrow">Language</span>
            <select
              className="field"
              value={draft.language}
              onChange={(e) =>
                set('language', e.target.value as GuildSettings['language'])
              }
            >
              <option value="pl">Polski</option>
              <option value="en">English</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="eyebrow">AI tone</span>
            <select
              className="field"
              value={draft.tone}
              onChange={(e) =>
                set('tone', e.target.value as GuildSettings['tone'])
              }
            >
              {['friendly', 'formal', 'playful', 'concise'].map((tone) => (
                <option key={tone} value={tone}>
                  {tone}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="eyebrow">Keep messages for (days)</span>
            <input
              type="number"
              min={1}
              max={365}
              className="field w-28"
              value={draft.retentionDays}
              onChange={(e) => set('retentionDays', Number(e.target.value))}
            />
          </label>
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.aiEnabled}
              onChange={(e) => set('aiEnabled', e.target.checked)}
            />
            AI answers (/ask, /summary, mentions)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.storeContent}
              onChange={(e) => set('storeContent', e.target.checked)}
            />
            Store message text (otherwise counts only)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.skipNsfw}
              onChange={(e) => set('skipNsfw', e.target.checked)}
            />
            Skip age-restricted channels
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <span className="eyebrow">Channels excluded from tracking</span>
          {channels.length === 0 ? (
            <Empty>No text channels recorded yet.</Empty>
          ) : (
            <ul className="scrollbox flex max-h-48 flex-col gap-1 pr-1 text-sm">
              {channels.map((c) => (
                <li key={c.id}>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.excludedChannelIds.includes(c.id)}
                      onChange={() => toggleChannel(c.id)}
                    />
                    <span className="text-fg-faint">#</span> {c.name}
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={save.isPending}
          >
            {save.isPending ? 'Saving…' : 'Save settings'}
          </button>
          {status && <span className="text-sm text-fg-muted">{status}</span>}
        </div>
      </form>
    </Panel>
  )
}

/** Download this server's stats, or delete everything the bot stores for it. */
function GuildData({
  guildId,
  guildLabel,
}: {
  guildId: string
  guildLabel: string
}) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    setBusy(true)
    setError(null)
    try {
      await api.deleteGuildData(guildId)
      // The guild is gone from the API now; reload so the view drops it cleanly.
      window.location.reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed')
      setBusy(false)
    }
  }

  return (
    <Panel title="Your data">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-fg-muted">
          Download this server&apos;s stats, or remove everything SOGGA stores for it.
        </p>
        <div className="flex flex-wrap gap-2">
          <a className="btn" href={api.exportGuildUrl(guildId, 'json')} download>
            Download JSON
          </a>
          <a className="btn" href={api.exportGuildUrl(guildId, 'csv')} download>
            Download CSV
          </a>
        </div>
        {!confirming ? (
          <button
            type="button"
            className="btn btn-quiet self-start text-crimson"
            onClick={() => setConfirming(true)}
          >
            Delete server data…
          </button>
        ) : (
          <div className="flex flex-col gap-3 rounded-[5px] border border-crimson/40 p-3">
            <p className="text-sm text-crimson">
              Delete all data SOGGA stores for {guildLabel}? This cannot be undone.
              While the bot stays on the server it will start recording again; remove
              the bot to stop it.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={remove}
              >
                {busy ? 'Deleting…' : 'Yes, delete'}
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                disabled={busy}
                onClick={() => setConfirming(false)}
              >
                Cancel
              </button>
            </div>
            {error && <ErrorText error={error} />}
          </div>
        )}
      </div>
    </Panel>
  )
}

function ChannelList({
  title,
  prefix,
  channels,
}: {
  title: string
  prefix?: string
  channels: any[]
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="eyebrow">{title}</h3>
      {channels.length === 0 ? (
        <Empty>none</Empty>
      ) : (
        <ul className="scrollbox flex max-h-64 flex-col gap-0.5 pr-1 text-sm">
          {channels.map((c) => (
            <li key={c.id} className="truncate">
              {prefix && <span className="text-fg-faint">{prefix} </span>}
              {c.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
