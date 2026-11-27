/**
 * Client for the backend REST API. Requests go to the same origin: Next.js rewrites
 * /api/* and /auth/* to the backend (next.config.ts), and the session is an HttpOnly
 * cookie the browser sends along. A 401 means "not signed in" and goes to /login.
 */

export interface SessionUser {
  id: string
  username: string
  avatar: string | null
  /** Guilds the user can read (admin or moderator). */
  guilds?: string[]
  /** Guilds the user fully administers (web settings, export, delete, members). */
  adminGuilds?: string[]
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { credentials: 'same-origin', ...init })
  if (response.status === 401) {
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.assign('/login')
    }
    throw new Error('Not signed in')
  }
  if (!response.ok) {
    throw new Error(`${init?.method ?? 'GET'} ${path} failed: HTTP ${response.status}`)
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
}

const id = (value: string) => encodeURIComponent(value)

export interface GuildActivity {
  daily: { day: string; count: number }[]
  /** Daily counts from the long-term aggregate (survives message retention). */
  longTerm?: { day: string; count: number }[]
  rhythm: { days: number; byHour: number[]; byWeekday: number[] }
  /** 7x24 matrix: weekday (Mon=0) by hour, last 14 days (Polish time). */
  heatmap?: number[][]
  channels: { channelId: string; name: string; count: number }[]
  voice: { channelId: string; name: string | null; joins: number; members: number }[]
  /** Joins and leaves per day, last 30 days (member growth). */
  membership?: { day: string; joins: number; leaves: number }[]
}

// The components read fields straight from the Prisma results, so responses stay `any`.
export const api = {
  getMe: () => request<SessionUser>('/auth/me'),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  /** Invalidate every session for this account, on all devices. */
  logoutAll: () => request<void>('/auth/logout-all', { method: 'POST' }),

  getUsers: (limit = 50) => request<any>(`/api/users?limit=${limit}`),
  getUser: (userId: string) => request<any>(`/api/users/${id(userId)}`),
  getUserActivity: (userId: string, days = 7) =>
    request<any>(`/api/users/${id(userId)}/activity?days=${days}`),

  getGuilds: (limit = 50) => request<any>(`/api/guilds?limit=${limit}`),
  getGuild: (guildId: string) => request<any>(`/api/guilds/${id(guildId)}`),
  getGuildUsers: (guildId: string) =>
    request<any>(`/api/guilds/${id(guildId)}/users`),

  /** Messages per day and hour, busiest text and voice channels; one member with userId. */
  getGuildActivity: (guildId: string, userId?: string) =>
    request<GuildActivity>(
      `/api/guilds/${id(guildId)}/activity${userId ? `?userId=${id(userId)}` : ''}`,
    ),

  getAiStatus: () => request<{ enabled: boolean; model: string }>('/api/ai/status'),
  /** AI summary of a guild, or of one member in it (cached by the backend for 30 min). */
  summarize: (guildId: string, userId?: string) =>
    request<{ text: string }>(`/api/guilds/${id(guildId)}/summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userId ? { userId } : {}),
    }),

  getLiveUsers: () => request<any>('/api/live/users'),
  getLiveGuild: (guildId: string) =>
    request<any>(`/api/live/guilds/${id(guildId)}`),

  /** Download link for a guild's stats (JSON or CSV); the cookie is sent with it. */
  exportGuildUrl: (guildId: string, format: 'json' | 'csv') =>
    `/api/guilds/${id(guildId)}/export?format=${format}`,
  /** Delete everything the bot stores for a guild. */
  deleteGuildData: (guildId: string) =>
    request<{ deleted: boolean }>(`/api/guilds/${id(guildId)}/data`, {
      method: 'DELETE',
    }),

  getGuildSettings: (guildId: string) =>
    request<GuildSettings>(`/api/guilds/${id(guildId)}/settings`),
  updateGuildSettings: (guildId: string, patch: Partial<GuildSettings>) =>
    request<GuildSettings>(`/api/guilds/${id(guildId)}/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),
}

/** Per-guild settings shared by the settings panel and the API client. */
export interface GuildSettings {
  language: 'pl' | 'en'
  tone: 'friendly' | 'formal' | 'playful' | 'concise'
  aiEnabled: boolean
  storeContent: boolean
  retentionDays: number
  skipNsfw: boolean
  excludedChannelIds: string[]
  aiChannelIds: string[]
}
