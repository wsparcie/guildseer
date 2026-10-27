'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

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
        <span className="font-pixel text-xs">{title}</span>
        <span className="text-nes-muted">
          {total} {unit}
        </span>
      </figcaption>
      <div className="h-48" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -24 }}>
            <CartesianGrid vertical={false} stroke="#4a5059" strokeDasharray="4 4" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#adafbc' }} tick={{ fill: '#adafbc', fontSize: 18 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#adafbc', fontSize: 18 }} />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.08)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="border-4 border-nes-white bg-nes-bg px-3 py-1 text-lg">
                    {label}: {payload[0].value} {unit}
                  </div>
                ) : null
              }
            />
            <Bar dataKey="count" fill={color} maxBarSize={36} isAnimationActive={false} />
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
  const buckets = new Map<string, { key: string; label: string; count: number }>()
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date()
    day.setHours(0, 0, 0, 0)
    day.setDate(day.getDate() - i)
    const key = dayKey(day)
    buckets.set(key, { key, label: day.toLocaleDateString('en-US', { weekday: 'short' }), count: 0 })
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
