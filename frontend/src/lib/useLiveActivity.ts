'use client'

import { useEffect, useState } from 'react'

export interface LiveActivity {
  at: string
  members: number
  messages: number
  activeMembers: number
  voiceJoins: number
  voiceMembers: number
  joinsToday: number
  leavesToday: number
}

/**
 * Server-sent live counts for one guild (10 s). WebSocket cannot be reached through the
 * single-port Next proxy, so the backend streams via SSE; the rest of the dashboard still
 * polls, so nothing breaks if the stream is unavailable.
 */
export function useLiveActivity(guildId: string | null) {
  const [data, setData] = useState<LiveActivity | null>(null)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!guildId) return
    setData(null)
    setConnected(false)
    const source = new EventSource(
      `/api/guilds/${encodeURIComponent(guildId)}/live`,
    )
    source.onopen = () => setConnected(true)
    source.onmessage = (event) => {
      try {
        setData(JSON.parse(event.data) as LiveActivity)
      } catch {
        // ignore malformed frames
      }
    }
    source.onerror = () => setConnected(false)
    return () => source.close()
  }, [guildId])

  return { data, connected }
}
