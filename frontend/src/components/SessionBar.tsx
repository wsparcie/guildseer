'use client'

import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** Signed-in user and a logout button; a missing session sends the browser to /login. */
export function SessionBar() {
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: api.getMe })

  async function logout() {
    await api.logout()
    window.location.assign('/login')
  }

  return (
    <div className="flex items-center justify-end gap-3 border-b px-6 py-2 text-sm">
      {me && <span className="text-gray-600">{me.username}</span>}
      <button onClick={logout} className="rounded-md border px-3 py-1 hover:bg-gray-50">
        Log out
      </button>
    </div>
  )
}
