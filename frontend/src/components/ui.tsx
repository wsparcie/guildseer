'use client'

import { cn } from '@/lib/utils'

export type Tone = 'primary' | 'success' | 'warning' | 'error'

export const TONE_TEXT: Record<Tone, string> = {
  primary: 'text-patina',
  success: 'text-moss',
  warning: 'text-lamp',
  error: 'text-crimson',
}

const TONE_VAR: Record<Tone, string> = {
  primary: 'var(--color-patina)',
  success: 'var(--color-moss)',
  warning: 'var(--color-lamp)',
  error: 'var(--color-crimson)',
}

export type Status = 'online' | 'idle' | 'dnd' | 'offline'

export const STATUSES: Record<
  Status,
  { label: string; dot: string; tone: Tone | null }
> = {
  online: { label: 'online', dot: 'bg-moss', tone: 'success' },
  idle: { label: 'idle', dot: 'bg-lamp', tone: 'warning' },
  dnd: { label: 'do not disturb', dot: 'bg-crimson', tone: 'error' },
  offline: { label: 'offline', dot: 'bg-ash', tone: null },
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function statusOf(user: any): Status {
  const value = user?.status?.value
  return typeof value === 'string' && value in STATUSES
    ? (value as Status)
    : 'offline'
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function guildName(guild: any): string {
  return (
    guild?.name?.value ??
    guild?.guildName?.value ??
    guild?.id ??
    'unknown guild'
  )
}

export function realRoles(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  roles: any[] | undefined,
): { id: string; name: string }[] {
  return (roles ?? []).filter((role) => role?.name && role.name !== '@everyone')
}

export function logValue(value: unknown): string {
  if (value === null || value === undefined) return '-'
  if (typeof value !== 'object') return String(value)
  if (Array.isArray(value)) {
    return value.map(logValue).join(', ') || '-'
  }
  const v = value as Record<string, unknown>
  if (typeof v.value === 'string') return v.value
  if (typeof v.name === 'string') return v.name
  if (typeof v.text === 'string') return v.text
  if (typeof v.url === 'string') return 'new avatar'
  return JSON.stringify(value).slice(0, 60)
}

export function timeAgo(value?: string | Date | null): string {
  if (!value) return '-'
  const date = new Date(value)
  const seconds = Math.round((Date.now() - date.getTime()) / 1000)
  if (seconds < 60) return 'just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)} d ago`
  return date.toLocaleDateString()
}

export const formatNumber = (value: number) => value.toLocaleString('en-US')

export function Panel({
  title,
  aside,
  className,
  children,
}: {
  title: string
  aside?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={cn('panel', className)}>
      <header className="panel-head">
        <h2 className="panel-title">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  )
}

export function StatTile({
  label,
  value,
  hint,
  tone = 'primary',
}: {
  label: string
  value: React.ReactNode
  hint?: string
  tone?: Tone
}) {
  return (
    <div
      className="panel stat"
      style={{ '--tone': TONE_VAR[tone] } as React.CSSProperties}
    >
      <span className="eyebrow">{label}</span>
      <span
        className={cn(
          'text-[1.75rem] font-semibold leading-tight tabular-nums',
          tone === 'primary' ? 'text-fg' : TONE_TEXT[tone],
        )}
      >
        {value}
      </span>
      {hint && <span className="text-sm text-fg-muted">{hint}</span>}
    </div>
  )
}

export function StatusBadge({
  status,
  compact = false,
}: {
  status: Status
  compact?: boolean
}) {
  const s = STATUSES[status]
  return (
    <span className="inline-flex items-center gap-2 text-sm" title={s.label}>
      <span className={cn('inline-block size-2 shrink-0 rounded-full', s.dot)} />
      {!compact && <span className="text-fg-muted">{s.label}</span>}
    </span>
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function Avatar({ user, size = 40 }: { user: any; size?: number }) {
  const url: string | undefined = user?.avatar?.url
  const initial = (user?.username ?? '?').slice(0, 1).toUpperCase()
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`${url}?size=${size > 48 ? 128 : 64}`}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="shrink-0 rounded-full bg-surface-3 ring-1 ring-line-strong"
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-surface-3 font-semibold text-fg-muted ring-1 ring-line-strong"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {initial}
    </span>
  )
}

export function Meter({
  value,
  max,
  tone = 'primary',
  label,
}: {
  value: number
  max: number
  tone?: Tone | 'neutral'
  label: string
}) {
  return (
    <progress
      className={cn('meter', tone !== 'primary' && `is-${tone}`)}
      value={value}
      max={Math.max(max, 1)}
      aria-label={label}
    />
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function RoleList({ roles }: { roles: any[] | undefined }) {
  const list = realRoles(roles)
  if (list.length === 0)
    return <span className="text-sm text-fg-faint">no roles</span>
  return (
    <ul className="flex flex-wrap gap-1.5">
      {list.map((role) => (
        <li key={role.id} className="chip">
          {role.name}
        </li>
      ))}
    </ul>
  )
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <p className="flex items-center gap-2.5 text-sm text-fg-muted" role="status">
      <span className="spinner" aria-hidden />
      {label}…
    </p>
  )
}

export function ErrorText({ error }: { error: unknown }) {
  return (
    <p className="text-sm text-crimson">
      {error instanceof Error ? error.message : 'Something went wrong'}
    </p>
  )
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-fg-muted">{children}</p>
}

export function RowButton({
  selected,
  onClick,
  children,
}: {
  selected?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'flex w-full items-center gap-3 rounded-[5px] px-3 py-2 text-left transition-colors',
        selected
          ? 'bg-lamp/10 shadow-[inset_2px_0_0_var(--color-lamp)]'
          : 'hover:bg-white/[0.04]',
      )}
    >
      {children}
    </button>
  )
}
