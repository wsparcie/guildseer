'use client'

import { useQuery } from '@tanstack/react-query'
import { PixelAvatar } from '@/components/retro'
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
    <div className="flex items-center gap-4 border border-steel-500 bg-steel-900/80 px-3 py-2 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.7)]">
      {me && (
        <>
          <PixelAvatar user={{ username: me.username, avatar }} size={40} />
          <span className="flex flex-col leading-tight">
            <span className="hud-label text-hazard">Operator</span>
            <span className="font-display text-sm font-semibold tracking-wide text-ivory">
              {me.username}
            </span>
          </span>
        </>
      )}
      <button type="button" onClick={logout} className="nes-btn is-error ml-2">
        Log out
      </button>
    </div>
  )
}
