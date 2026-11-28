'use client'

import { Fragment } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CHART, chartTooltip } from '@/components/ActivityChart'
import {
  Empty,
  ErrorText,
  Loading,
  Meter,
  Panel,
  formatNumber,
} from '@/components/ui'
import { api } from '@/lib/api'
import { REFRESH_MS } from '@/lib/queries'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function useActivity(guildId: string, userId?: string) {
  return useQuery({
    queryKey: ['guild-activity', guildId, userId ?? null],
    queryFn: () => api.getGuildActivity(guildId, userId),
    refetchInterval: REFRESH_MS,
  })
}

/** When people write: by hour of day and by weekday (Polish time). */
export function RhythmCharts({
  guildId,
  userId,
}: {
  guildId: string
  userId?: string
}) {
  const activity = useActivity(guildId, userId)
  if (activity.isPending) return <Loading />
  if (activity.error) return <ErrorText error={activity.error} />
  const { byHour, byWeekday } = activity.data.rhythm
  if (byHour.every((v) => v === 0))
    return <Empty>No messages in the last 14 days.</Empty>

  return (
    <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
      <Bars
        title="By hour (Polish time)"
        data={byHour.map((count, hour) => ({ label: String(hour), count }))}
        color={CHART.patina}
      />
      <Bars
        title="By weekday"
        data={byWeekday.map((count, i) => ({ label: WEEKDAYS[i], count }))}
        color={CHART.lamp}
      />
    </div>
  )
}

/** README: "statystyki kanałów głosowych". Joins per voice channel, last 7 days. */
export function VoicePanel({ guildId }: { guildId: string }) {
  const activity = useActivity(guildId)
  const voice = activity.data?.voice ?? []
  const top = voice[0]?.joins ?? 0
  return (
    <Panel
      title="Top voice channels"
      aside={<span className="text-xs text-fg-faint">joins · people, 7 days</span>}
    >
      {activity.isPending ? (
        <Loading />
      ) : activity.error ? (
        <ErrorText error={activity.error} />
      ) : voice.length === 0 ? (
        <Empty>Nobody joined a voice channel this week.</Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {voice.map((v) => (
            <li
              key={v.channelId}
              className="grid grid-cols-[minmax(0,10rem)_1fr_5.5rem] items-center gap-3"
            >
              <span className="truncate">{v.name ?? v.channelId}</span>
              <Meter
                value={v.joins}
                max={top}
                tone="success"
                label={`${v.joins} joins`}
              />
              <span className="text-right tabular-nums">
                {formatNumber(v.joins)}{' '}
                <span className="text-fg-faint">· {v.members}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/** Member growth: joins and leaves per day, last 30 days. */
export function MemberGrowth({ guildId }: { guildId: string }) {
  const activity = useActivity(guildId)
  const membership = activity.data?.membership ?? []
  const joins = membership.reduce((n, d) => n + d.joins, 0)
  const leaves = membership.reduce((n, d) => n + d.leaves, 0)
  const net = joins - leaves

  return (
    <Panel
      title="Member growth"
      aside={<span className="text-xs text-fg-faint">joins / leaves, 30 days</span>}
    >
      {activity.isPending ? (
        <Loading />
      ) : activity.error ? (
        <ErrorText error={activity.error} />
      ) : membership.length === 0 ? (
        <Empty>No join or leave events yet.</Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-6 text-sm">
            <span>
              <span className="font-semibold text-moss">{formatNumber(joins)}</span>{' '}
              <span className="text-fg-muted">joined</span>
            </span>
            <span>
              <span className="font-semibold text-crimson">{formatNumber(leaves)}</span>{' '}
              <span className="text-fg-muted">left</span>
            </span>
            <span className="tabular-nums text-fg-muted">
              net <span className="text-fg">{net >= 0 ? `+${net}` : net}</span>
            </span>
          </div>
          <div className="h-40" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={membership}
                margin={{ top: 8, right: 4, bottom: 0, left: -24 }}
              >
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={{ stroke: CHART.axis }}
                  tick={CHART.tick}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={CHART.tick}
                />
                <Tooltip cursor={{ fill: CHART.cursor }} content={chartTooltip('members')} />
                <Bar
                  dataKey="joins"
                  fill={CHART.moss}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="leaves"
                  fill={CHART.crimson}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </Panel>
  )
}

/** 7x24 heatmap of messages by weekday and hour (Polish time), last 14 days. */
export function ActivityHeatmap({
  guildId,
  userId,
}: {
  guildId: string
  userId?: string
}) {
  const activity = useActivity(guildId, userId)
  const matrix = activity.data?.heatmap ?? []
  const total = matrix.flat().reduce((sum, n) => sum + n, 0)
  const max = Math.max(1, ...matrix.flat())

  if (activity.isPending) return <Loading />
  if (activity.error) return <ErrorText error={activity.error} />
  if (total === 0) return <Empty>No messages in the last 14 days.</Empty>

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[560px] gap-[3px]"
          style={{ gridTemplateColumns: '2.4rem repeat(24, minmax(0, 1fr))' }}
        >
          <span />
          {Array.from({ length: 24 }, (_, hour) => (
            <span key={hour} className="text-center text-[10px] text-fg-faint">
              {hour % 3 === 0 ? hour : ''}
            </span>
          ))}
          {matrix.map((row, weekday) => (
            <Fragment key={weekday}>
              <span className="eyebrow text-[10px] leading-4">
                {WEEKDAYS[weekday]}
              </span>
              {row.map((count, hour) => (
                <span
                  key={hour}
                  title={`${WEEKDAYS[weekday]} ${hour}:00 — ${formatNumber(count)} messages`}
                  className="h-4 rounded-[2px] bg-patina"
                  style={{
                    opacity: count === 0 ? 0.05 : 0.18 + 0.82 * (count / max),
                  }}
                />
              ))}
            </Fragment>
          ))}
        </div>
      </div>
      <p className="text-xs text-fg-faint">
        Messages by weekday and hour (Polish time), last 14 days. Darker = busier.
      </p>
    </div>
  )
}

/** Messages per day from the long-term aggregate (survives message retention). */
export function LongTermTrend({ guildId }: { guildId: string }) {
  const activity = useActivity(guildId)
  const data = activity.data?.longTerm ?? []
  const total = data.reduce((n, d) => n + d.count, 0)

  if (activity.isPending) return <Loading />
  if (activity.error) return <ErrorText error={activity.error} />
  if (total === 0)
    return <Empty>No long-term data yet (it builds up as the aggregate refreshes).</Empty>

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="eyebrow">Messages per day (up to a year)</figcaption>
      <div className="h-48" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -24 }}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={{ stroke: CHART.axis }}
              tick={CHART.tick}
              interval="preserveStartEnd"
              minTickGap={40}
            />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={CHART.tick} />
            <Tooltip cursor={{ fill: CHART.cursor }} content={chartTooltip('messages')} />
            <Area
              dataKey="count"
              stroke={CHART.patina}
              fill={CHART.patina}
              fillOpacity={0.18}
              strokeWidth={1.5}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}

function Bars({
  title,
  data,
  color,
}: {
  title: string
  data: { label: string; count: number }[]
  color: string
}) {
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="eyebrow">{title}</figcaption>
      <div className="h-48" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -24 }}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: CHART.axis }}
              tick={CHART.tick}
              interval="preserveStartEnd"
            />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={CHART.tick} />
            <Tooltip cursor={{ fill: CHART.cursor }} content={chartTooltip('messages')} />
            <Bar dataKey="count" fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
