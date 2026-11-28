'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Emblem } from '@/components/Emblem'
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
    // pb: leave the skyline at the bottom of the page uncovered once you scroll to the end.
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pt-6 pb-48 sm:px-6 sm:pt-8">
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <Emblem className="h-11 w-11 shrink-0 text-fg" />
            <div className="flex flex-col gap-1">
              <h1 className="wordmark text-xl leading-none sm:text-2xl">Arkham Archive</h1>
              <span className="eyebrow">Discord activity</span>
            </div>
          </div>
          <SessionBar />
        </div>

        <nav
          aria-label="Views"
          className="flex gap-6 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-line)]"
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
  )
}
