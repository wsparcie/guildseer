'use client'

import {
  Avatar,
  Empty,
  ErrorText,
  Loading,
  Meter,
  Panel,
  RowButton,
  STATUSES,
  StatTile,
  StatusBadge,
  formatNumber,
  guildName,
  statusOf,
  timeAgo,
  type Status,
} from '@/components/ui'
import { useGuilds, useUsers } from '@/lib/queries'
import { AiSummary } from '@/components/AiSummary'

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Global scope: everyone the bot sees across all guilds. */
export function OverviewView({
  onOpenUser,
  onOpenGuild,
}: {
  onOpenUser: (id: string) => void
  onOpenGuild: (id: string) => void
}) {
  const users = useUsers()
  const guilds = useGuilds()

  if (users.isPending || guilds.isPending) return <Loading />
  if (users.error) return <ErrorText error={users.error} />
  if (guilds.error) return <ErrorText error={guilds.error} />

  const userList: any[] = users.data ?? []
  const guildList: any[] = guilds.data ?? []

  const byStatus = Object.fromEntries(
    (Object.keys(STATUSES) as Status[]).map((s) => [s, 0]),
  ) as Record<Status, number>
  for (const user of userList) byStatus[statusOf(user)]++
  const onlineNow = userList.length - byStatus.offline

  const totalMessages = guildList.reduce((sum, g) => sum + (g._count?.messages ?? 0), 0)
  const totalVoice = guildList.reduce((sum, g) => sum + (g._count?.voiceStates ?? 0), 0)

  const talkers = userList
    .filter((u) => (u._count?.messages ?? 0) > 0)
    .sort((a, b) => b._count.messages - a._count.messages)
    .slice(0, 6)
  const topCount = talkers[0]?._count.messages ?? 0

  // The API orders users by updatedAt, which changes with every presence update.
  const recent = userList.slice(0, 8)

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Members" value={formatNumber(userList.length)} hint="tracked users" />
        <StatTile
          label="Online now"
          value={formatNumber(onlineNow)}
          hint={`of ${formatNumber(userList.length)}`}
          tone="success"
        />
        <StatTile label="Messages" value={formatNumber(totalMessages)} hint="archived" />
        <StatTile label="Voice events" value={formatNumber(totalVoice)} hint="joins, mutes, streams" />
      </div>

      {guildList[0] && <AiSummary guildId={guildList[0].id} />}

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <div className="flex flex-col gap-8">
          <Panel title="Status">
            <ul className="flex flex-col gap-3.5">
              {(Object.keys(STATUSES) as Status[]).map((status) => (
                <li key={status} className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-3">
                  <StatusBadge status={status} />
                  <Meter
                    value={byStatus[status]}
                    max={userList.length}
                    tone={STATUSES[status].tone ?? 'neutral'}
                    label={`${STATUSES[status].label}: ${byStatus[status]}`}
                  />
                  <span className="text-right tabular-nums">{byStatus[status]}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Most active">
            {talkers.length === 0 ? (
              <Empty>No messages archived yet.</Empty>
            ) : (
              <ul className="-mx-3 flex flex-col gap-0.5">
                {talkers.map((user, i) => (
                  <li key={user.id}>
                    <RowButton onClick={() => onOpenUser(user.id)}>
                      <span className="w-4 text-sm font-semibold tabular-nums text-accent">{i + 1}</span>
                      <Avatar user={user} size={30} />
                      <span className="min-w-0 flex-1 truncate">{user.username}</span>
                      <span className="hidden w-24 shrink-0 sm:block">
                        <Meter value={user._count.messages} max={topCount} label="messages" />
                      </span>
                      <span className="w-14 text-right tabular-nums">
                        {formatNumber(user._count.messages)}
                      </span>
                    </RowButton>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-8">
          <Panel title="Recently seen">
            {recent.length === 0 ? (
              <Empty>The bot has not seen anyone yet.</Empty>
            ) : (
              <ul className="-mx-3 flex flex-col gap-0.5">
                {recent.map((user) => (
                  <li key={user.id}>
                    <RowButton onClick={() => onOpenUser(user.id)}>
                      <Avatar user={user} size={30} />
                      <span className="flex min-w-0 flex-1 flex-col leading-snug">
                        <span className="truncate">{user.username}</span>
                        {user.activities?.[0]?.name && (
                          <span className="truncate text-sm text-fg-muted">
                            {user.activities[0].name}
                          </span>
                        )}
                      </span>
                      <StatusBadge status={statusOf(user)} compact />
                      <span className="w-20 shrink-0 text-right text-sm text-fg-muted">
                        {timeAgo(user.updatedAt)}
                      </span>
                    </RowButton>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Guilds">
            {guildList.length === 0 ? (
              <Empty>The bot is not in any guild.</Empty>
            ) : (
              <ul className="-mx-3 flex flex-col gap-0.5">
                {guildList.map((guild) => (
                  <li key={guild.id}>
                    <RowButton onClick={() => onOpenGuild(guild.id)}>
                      <span className="min-w-0 flex-1 truncate">{guildName(guild)}</span>
                      <span className="text-sm text-fg-muted tabular-nums">
                        {guild._count?.userGuilds ?? 0} members ·{' '}
                        {formatNumber(guild._count?.messages ?? 0)} messages
                      </span>
                    </RowButton>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
