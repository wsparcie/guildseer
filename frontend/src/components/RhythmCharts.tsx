'use client'

import { useQuery } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Empty,
  ErrorText,
  Loading,
  Meter,
  Panel,
  formatNumber,
} from '@/components/retro'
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
        color="#b06bff"
      />
      <Bars
        title="By weekday"
        data={byWeekday.map((count, i) => ({ label: WEEKDAYS[i], count }))}
        color="#5dd600"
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
    <Panel title="Top voice channels, 7 days">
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
              className="grid grid-cols-[minmax(0,10rem)_1fr_6rem] items-center gap-3"
            >
              <span className="truncate">&gt; {v.name ?? v.channelId}</span>
              <Meter
                value={v.joins}
                max={top}
                tone="success"
                label={`${v.joins} joins`}
              />
              <span className="text-right">
                {formatNumber(v.joins)}{' '}
                <span className="text-nes-muted">/ {v.members}p</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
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
      <figcaption className="hud-label">{title}</figcaption>
      <div className="h-48" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 4, bottom: 0, left: -24 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="#321a52"
              strokeDasharray="2 4"
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: '#7a52a0' }}
              tick={{
                fill: '#b89fda',
                fontSize: 13,
                fontFamily: 'var(--font-comic)',
              }}
              interval="preserveStartEnd"
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{
                fill: '#b89fda',
                fontSize: 13,
                fontFamily: 'var(--font-comic)',
              }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(176,107,255,0.14)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="border-[3px] border-ink bg-hazard px-3 py-1 font-hud text-sm font-bold text-ink shadow-[4px_4px_0_0_#0b0414]">
                    {label}: {payload[0].value} messages
                  </div>
                ) : null
              }
            />
            <Bar dataKey="count" fill={color} isAnimationActive={false} />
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
