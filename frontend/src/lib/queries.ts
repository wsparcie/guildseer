import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export const REFRESH_MS = 30_000
export const LIVE_REFRESH_MS = 10_000

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => api.getUsers(200),
    refetchInterval: REFRESH_MS,
  })
}

export function useGuilds() {
  return useQuery({
    queryKey: ['guilds'],
    queryFn: () => api.getGuilds(50),
    refetchInterval: REFRESH_MS,
  })
}
