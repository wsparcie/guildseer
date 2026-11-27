'use client'

import { useQuery } from '@tanstack/react-query'
import { Avatar } from '@/components/ui'
import { api } from '@/lib/api'

/** Signed-in user and a logout button; a missing session sends the browser to /login. */
export function SessionBar() {
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: api.getMe })

  async function logout() {
    await api.logout()
    window.location.assign('/login')
  }

  async function logoutEverywhere() {
    await api.logoutAll()
    window.location.assign('/login')
  }

  // The session stores Discord's avatar hash, not a URL.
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
      <button
        type="button"
        onClick={logoutEverywhere}
        className="text-xs text-fg-faint hover:text-fg"
        title="Sign out of this account on every device"
      >
        Log out everywhere
      </button>
    </div>
  )
}
