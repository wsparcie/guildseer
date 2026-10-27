'use client'

import { useState } from 'react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { PixelLogo } from '@/components/PixelLogo'
import { SessionBar } from '@/components/SessionBar'
import { GuildsView } from '@/components/views/GuildsView'
import { LiveView } from '@/components/views/LiveView'
import { OverviewView } from '@/components/views/OverviewView'
import { UsersView } from '@/components/views/UsersView'
import { cn } from '@/lib/utils'

const VIEWS = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'Users' },
  { id: 'guilds', label: 'Guilds' },
  { id: 'live', label: 'Live' },
] as const

type View = (typeof VIEWS)[number]['id']

/** The dashboard shell: logo, session, view switcher. The selected user and guild live here
    so a click in one view (a member in a guild table) can open another (that member's page). */
export function Dashboard() {
  const [view, setView] = useState<View>('overview')
  const [userId, setUserId] = useState<string | null>(null)
  const [guildId, setGuildId] = useState<string | null>(null)

  const openUser = (id: string) => {
    setUserId(id)
    setView('users')
  }
  const openGuild = (id: string) => {
    setGuildId(id)
    setView('guilds')
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-4">
          <PixelLogo className="w-56 sm:w-72" />
          <p className="text-nes-muted">Discord activity tracker</p>
        </div>
        <SessionBar />
      </header>

      <nav aria-label="Views" className="flex flex-wrap gap-3">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            className={cn('nes-btn', view === v.id && 'is-primary')}
            aria-current={view === v.id ? 'page' : undefined}
            onClick={() => setView(v.id)}
          >
            {v.label}
          </button>
        ))}
      </nav>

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
