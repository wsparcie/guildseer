import Link from 'next/link'
import { Emblem } from './Emblem'

const PERMISSIONS = 1133568
const clientId = process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID
const inviteUrl = clientId
  ? `https://discord.com/oauth2/authorize?client_id=${clientId}&scope=bot%20applications.commands&permissions=${PERMISSIONS}`
  : null

export function Landing() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-10 px-4 pt-16 pb-40 sm:px-6">
      <header className="flex flex-col items-center gap-4 text-center">
        <Emblem className="h-14 w-14 text-fg" />
        <h1 className="wordmark text-4xl">SOGGA</h1>
        <p className="eyebrow">Arkham Archive · Discord activity</p>
        <p className="max-w-xl text-fg-muted">
          Private analytics for the Discord communities you run. See when your server is
          alive, who keeps it going and how it grows — without selling or sharing
          anyone&apos;s data.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Link className="btn btn-primary" href="/login">
            Sign in
          </Link>
          {inviteUrl && (
            <a className="btn" href={inviteUrl}>
              Add to Discord
            </a>
          )}
        </div>
        {!inviteUrl && (
          <p className="text-xs text-fg-faint">
            Invite links appear once NEXT_PUBLIC_DISCORD_CLIENT_ID is set.
          </p>
        )}
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <Feature
          title="Activity"
          body="Messages per day and hour, busiest channels, voice time and peak hours."
        />
        <Feature
          title="Members"
          body="Growth and joins, and each member's rhythm, channels and frequent apps."
        />
        <Feature
          title="AI summaries"
          body="A weekly recap of what happened on the server, in your language."
        />
      </section>

      <section className="panel flex flex-col gap-3 p-6">
        <h2 className="panel-title">What it records</h2>
        <ul className="flex flex-col gap-1.5 text-sm text-fg-muted">
          <li>
            <span className="text-fg">Messages</span> — counts, channels and timing for 1 year
            by default; the text itself is off by default and only stored if an admin enables it.
          </li>
          <li>
            <span className="text-fg">Voice</span> — joins, channels and time in voice, kept
            7 days.
          </li>
          <li>
            <span className="text-fg">Presence</span> — status, games and apps, and when
            profiles change, kept 14 days.
          </li>
        </ul>
      </section>

      <section className="panel flex flex-col gap-3 p-6">
        <h2 className="panel-title">Your data stays yours</h2>
        <ul className="flex flex-col gap-1.5 text-sm text-fg-muted">
          <li>Only the people who manage a server see that server&apos;s data.</li>
          <li>
            <code className="chip">/forget-me</code> deletes a member&apos;s data and stops
            tracking them.
          </li>
          <li>Removing the bot from a server deletes everything held for it.</li>
          <li>Self-hosted: the data lives in your own database, not a third party&apos;s.</li>
        </ul>
      </section>

      <footer className="flex flex-col items-center gap-2 text-center text-sm text-fg-faint">
        <Link href="/login" className="hover:text-fg">
          Sign in to see your servers
        </Link>
        <Link href="/privacy" className="hover:text-fg">
          Privacy · Terms
        </Link>
        <p>
          Beta version. A student and hobby project with no uptime or continuity guarantees. Data may be deleted and features changed without notice.
        </p>
      </footer>
    </main>
  )
}

function Feature({ title, body }: { title: string; body: string }) {
  return (
    <div className="panel flex flex-col gap-2 p-5">
      <h2 className="panel-title">{title}</h2>
      <p className="text-sm text-fg-muted">{body}</p>
    </div>
  )
}
