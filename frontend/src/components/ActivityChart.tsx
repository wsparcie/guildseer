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
        <span className="hud-label">{title}</span>
        <span className="text-sm text-nes-muted">
          {total} {unit}
        </span>
      </figcaption>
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
                    {label}: {payload[0].value} {unit}
                  </div>
                ) : null
              }
            />
            <Bar
              dataKey="count"
              fill={color}
              maxBarSize={36}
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
