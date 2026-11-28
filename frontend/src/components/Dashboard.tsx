'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { SessionBar } from '@/components/SessionBar'
import { GuildsView } from '@/components/views/GuildsView'
import { LiveView } from '@/components/views/LiveView'
import { OverviewView } from '@/components/views/OverviewView'
import { UsersView } from '@/components/views/UsersView'
import { api } from '@/lib/api'

const VIEWS = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'Users' },
  { id: 'guilds', label: 'Guilds' },
  { id: 'live', label: 'Live' },
] as const

type View = (typeof VIEWS)[number]['id']

/** The dashboard shell: wordmark, session, view tabs. The selected user and guild live here
    so a click in one view (a member in a guild table) can open another (that member's page). */
export function Dashboard() {
  const [view, setView] = useState<View>('overview')
  const [userId, setUserId] = useState<string | null>(null)
  const [guildId, setGuildId] = useState<string | null>(null)
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: api.getMe })
  // Users and Live show member-level data, which only admins of a guild may see.
  const isAdmin = (me?.adminGuilds?.length ?? 0) > 0
  const views = VIEWS.filter((v) =>
    v.id === 'users' || v.id === 'live' ? isAdmin : true,
  )

  const openUser = (id: string) => {
    setUserId(id)
    setView('users')
  }
  const openGuild = (id: string) => {
    setGuildId(id)
    setView('guilds')
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-night/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-block size-3.5 rounded-[4px] bg-accent" aria-hidden />
            <div className="flex flex-col leading-tight">
              <span className="wordmark text-base">SOGGA</span>
              <span className="text-xs text-fg-faint">Discord analytics</span>
            </div>
          </div>
          <SessionBar />
        </div>

        <nav
          aria-label="Views"
          className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 shadow-[inset_0_-1px_0_var(--color-line)] sm:px-6"
        >
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              className="tab"
              aria-current={view === v.id ? 'page' : undefined}
              onClick={() => setView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6">
        {/* key: a crash in one view must not stick when switching to another. */}
        <ErrorBoundary key={view}>
          {view === 'overview' && <OverviewView onOpenUser={openUser} onOpenGuild={openGuild} />}
          {view === 'users' && <UsersView selectedId={userId} onSelect={setUserId} />}
          {view === 'guilds' && (
            <GuildsView selectedId={guildId} onSelect={setGuildId} onOpenUser={openUser} />
          )}
          {view === 'live' && <LiveView onOpenUser={openUser} />}
        </ErrorBoundary>
      </div>
    </div>
  )
}
