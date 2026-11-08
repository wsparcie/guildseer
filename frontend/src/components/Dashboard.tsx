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
  { id: 'overview', label: 'Overview', code: '01' },
  { id: 'users', label: 'Users', code: '02' },
  { id: 'guilds', label: 'Guilds', code: '03' },
  { id: 'live', label: 'Live', code: '04' },
] as const

type View = (typeof VIEWS)[number]['id']

/** The dashboard shell: crest, session, view switcher. The selected user and guild live here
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
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <PixelLogo className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" />
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-4xl leading-none tracking-wide text-hazard sm:text-5xl">
                Why So Serious?
              </h1>
              <span className="hud-label text-ion">Clown Prince Analytics</span>
              <span className="text-sm text-nes-muted">Discord activity tracker</span>
            </div>
          </div>
          <SessionBar />
        </div>
        <div className="scan-rule" aria-hidden />
      </header>

      <nav
        aria-label="Views"
        className="flex flex-wrap gap-2 border-b border-steel-600 pb-3"
      >
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            className={cn('nes-btn flex items-center gap-2', view === v.id && 'is-primary')}
            aria-current={view === v.id ? 'page' : undefined}
            onClick={() => setView(v.id)}
          >
            <span
              className={cn(
                'text-[0.55rem] tracking-[0.1em] opacity-70',
                view === v.id && 'opacity-90',
              )}
            >
              {v.code}
            </span>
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
