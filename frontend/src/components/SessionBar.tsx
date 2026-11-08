'use client'

import { useQuery } from '@tanstack/react-query'
import { Avatar } from '@/components/ui'
import { api } from '@/lib/api'

export function SessionBar() {
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: api.getMe })

  async function logout() {
    await api.logout()
    window.location.assign('/login')
  }

  const avatar = me?.avatar
    ? { url: `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png` }
    : null

  return (
    <div className="flex items-center gap-3">
      {me && (
        <>
          <Avatar user={{ username: me.username, avatar }} size={34} />
          <span className="flex flex-col leading-tight">
            <span className="text-xs text-fg-faint">Signed in as</span>
            <span className="text-sm font-semibold text-fg">{me.username}</span>
          </span>
        </>
      )}
      <button type="button" onClick={logout} className="btn btn-quiet ml-2">
        Log out
      </button>
    </div>
  )
}
