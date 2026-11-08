'use client'

import { cn } from '@/lib/utils'

/* Small NES.css building blocks and helpers shared by the dashboard views. The API returns
   Prisma rows as they are, so the helpers read their JSON fields defensively. */

export type Tone = 'primary' | 'success' | 'warning' | 'error'

export const TONE_TEXT: Record<Tone, string> = {
  primary: 'text-ion',
  success: 'text-toxic',
  warning: 'text-hazard',
  error: 'text-blood',
}

export type Status = 'online' | 'idle' | 'dnd' | 'offline'

export const STATUSES: Record<
  Status,
  { label: string; dot: string; tone: Tone | null }
> = {
  online: { label: 'online', dot: 'bg-toxic', tone: 'success' },
  idle: { label: 'idle', dot: 'bg-hazard', tone: 'warning' },
  dnd: { label: 'do not disturb', dot: 'bg-blood', tone: 'error' },
  offline: { label: 'offline', dot: 'bg-steel-500', tone: null },
}

/** Status of a user row (`status` is `{ value, timestamp }`). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function statusOf(user: any): Status {
  const value = user?.status?.value
  return typeof value === 'string' && value in STATUSES
    ? (value as Status)
    : 'offline'
}

/** Guild names are stored as `{ value, timestamp }`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function guildName(guild: any): string {
  return (
    guild?.name?.value ??
    guild?.guildName?.value ??
    guild?.id ??
    'unknown guild'
  )
}

/** Roles without @everyone, which every member has. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function realRoles(
  roles: any[] | undefined,
): { id: string; name: string }[] {
  return (roles ?? []).filter((role) => role?.name && role.name !== '@everyone')
}

/** A user log value (status, avatar, activities...) as short text. */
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

/** "just now", "5 min ago", "3 h ago", then the date. */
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
  className,
  children,
}: {
  title: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={cn('nes-container is-dark with-title', className)}>
      <h2 className="title">{title}</h2>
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
    <div className="nes-container is-dark flex flex-col gap-3 p-4">
      <span className="text-nes-muted uppercase tracking-wide">{label}</span>
      <span className={cn('font-display text-2xl font-bold leading-none', TONE_TEXT[tone])}>
        {value}
      </span>
      {hint && <span className="text-base text-nes-muted">{hint}</span>}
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
    <span className="inline-flex items-center gap-2" title={s.label}>
      <span className={cn('inline-block size-3 shrink-0', s.dot)} />
      {!compact && (
        <span className={s.tone ? TONE_TEXT[s.tone] : 'text-nes-muted'}>
          {s.label}
        </span>
      )}
    </span>
  )
}

/** Discord avatar drawn as pixels, or a letter block when the user has none. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function PixelAvatar({ user, size = 40 }: { user: any; size?: number }) {
  const url: string | undefined = user?.avatar?.url
  const initial = (user?.username ?? '?').slice(0, 1).toUpperCase()
  if (url) {
    return (
      // A plain <img>: next/image would route Discord's CDN through Next's image optimizer.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`${url}?size=64`}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="pixelated shrink-0 border border-steel-500 bg-steel-900"
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center border border-steel-500 bg-steel-900 font-display text-xs font-bold text-hazard"
      style={{ width: size, height: size }}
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
  /** `pattern` is NES.css's hatched grey bar, for values that carry no status. */
  tone?: Tone | 'pattern'
  label: string
}) {
  return (
    <progress
      className={cn('nes-progress', `is-${tone}`)}
      value={value}
      max={Math.max(max, 1)}
      aria-label={label}
    />
  )
}

/** Role names as small pixel-bordered tags. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function RoleList({ roles }: { roles: any[] | undefined }) {
  const list = realRoles(roles)
  if (list.length === 0)
    return <span className="text-lg text-nes-muted">no roles</span>
  return (
    <ul className="flex flex-wrap gap-2">
      {list.map((role) => (
        <li
          key={role.id}
          className="border-2 border-steel-500 px-2 text-lg leading-tight"
        >
          {role.name}
        </li>
      ))}
    </ul>
  )
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <p className="animate-pulse font-display text-xs tracking-[0.24em] uppercase text-hazard">
      {label}...
    </p>
  )
}

export function ErrorText({ error }: { error: unknown }) {
  return (
    <p className="nes-text is-error">
      {error instanceof Error ? error.message : 'Something went wrong'}
    </p>
  )
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-nes-muted">{children}</p>
}

/** A list row that works as a button: full width, focusable, highlighted when selected. */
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
        'flex w-full items-center gap-3 border-2 px-3 py-2 text-left font-hud text-base transition-colors',
        selected
          ? 'border-hazard bg-hazard/20'
          : 'border-transparent hover:border-steel-500 hover:bg-white/5',
      )}
    >
      {children}
    </button>
  )
}
