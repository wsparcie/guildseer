/**
 * Client for the backend REST API. Requests go to the same origin: Next.js rewrites
 * /api/* and /auth/* to the backend (next.config.ts), and the session is an HttpOnly
 * cookie the browser sends along. A 401 means "not signed in" and goes to /login.
 */

export interface SessionUser {
  id: string
  username: string
  avatar: string | null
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

// The components read fields straight from the Prisma results, so responses stay `any`.
export const api = {
  getMe: () => request<SessionUser>('/auth/me'),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),

  getUsers: (limit = 50) => request<any>(`/api/users?limit=${limit}`),
  getUser: (userId: string) => request<any>(`/api/users/${id(userId)}`),
  getUserActivity: (userId: string, days = 7) =>
    request<any>(`/api/users/${id(userId)}/activity?days=${days}`),

  getGuilds: (limit = 50) => request<any>(`/api/guilds?limit=${limit}`),
  getGuild: (guildId: string) => request<any>(`/api/guilds/${id(guildId)}`),
  getGuildUsers: (guildId: string) =>
    request<any>(`/api/guilds/${id(guildId)}/users`),

  getLiveUsers: () => request<any>('/api/live/users'),
  getLiveGuild: (guildId: string) =>
    request<any>(`/api/live/guilds/${id(guildId)}`),
}
