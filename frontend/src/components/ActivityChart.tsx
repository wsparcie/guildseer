'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

/** Chart colours (the CSS palette in globals.css) and axis styling, shared by every chart. */
export const CHART = {
  teal: '#53c1b0',
  amber: '#d6a13c',
  green: '#4fc27f',
  red: '#e06c75',
  grid: '#1c232c',
  axis: '#343f4c',
  cursor: 'rgba(255,255,255,0.03)',
  tick: { fill: '#98a3b3', fontSize: 12, fontFamily: 'Inter, ui-sans-serif, system-ui' },
}

/** Tooltip body: `label: value unit`. */
export function chartTooltip(unit: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, react/display-name
  return ({ active, payload, label }: any) =>
    active && payload?.length ? (
      <div className="rounded-[5px] border border-line-strong bg-surface px-3 py-1.5 text-sm shadow-lg">
        <span className="text-fg-muted">{label}:</span>{' '}
        <span className="font-semibold tabular-nums text-fg">{payload[0].value}</span>{' '}
        <span className="text-fg-muted">{unit}</span>
      </div>
    ) : null
}

/** Events per day for the last `days` days (today included), one bar per day. */
export function DailyBars({
  title,
  unit,
  timestamps,
  color,
  days = 7,
}: {
  title: string
  unit: string
  timestamps: string[]
  color: string
  days?: number
}) {
  const data = perDay(timestamps, days)
  const total = data.reduce((sum, d) => sum + d.count, 0)

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className="eyebrow">{title}</span>
        <span className="text-sm text-fg-muted tabular-nums">
          {total} {unit}
        </span>
      </figcaption>
      <div className="h-48" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -24 }}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: CHART.axis }}
              tick={CHART.tick}
            />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={CHART.tick} />
            <Tooltip cursor={{ fill: CHART.cursor }} content={chartTooltip(unit)} />
            <Bar
              dataKey="count"
              fill={color}
              maxBarSize={32}
              radius={[3, 3, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* The same numbers for screen readers. */}
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.key}</th>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

function perDay(timestamps: string[], days: number) {
  const buckets = new Map<
    string,
    { key: string; label: string; count: number }
  >()
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date()
    day.setHours(0, 0, 0, 0)
    day.setDate(day.getDate() - i)
    const key = dayKey(day)
    buckets.set(key, {
      key,
      label: day.toLocaleDateString('en-US', { weekday: 'short' }),
      count: 0,
    })
  }
  for (const ts of timestamps) {
    const bucket = buckets.get(dayKey(new Date(ts)))
    if (bucket) bucket.count++
  }
  return [...buckets.values()]
}

// Local calendar day, so a message at 23:30 counts for the day the viewer saw it.
const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
