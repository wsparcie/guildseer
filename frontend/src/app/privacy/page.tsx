import type { Metadata } from 'next'
import { Legal, Section } from '@/components/Legal'

export const metadata: Metadata = {
  title: 'Guildseer: Privacy Policy',
  robots: { index: false, follow: false },
}

export default function PrivacyPage() {
  return (
    <Legal title="Privacy Policy">
      <p>
        Guildseer is a Discord bot that records activity on servers for the people who run
        them, and shows it on a private dashboard. This policy explains what is collected,
        why, how long it is kept, and how to delete it.
      </p>

      <Section title="Data controller">
        <p>
          The operator of the Guildseer bot (the person who runs the bot and the dashboard).
          Contact: <a href="mailto:privacy@ksztabert.eu" className="underline">privacy@ksztabert.eu</a>.
        </p>
      </Section>

      <Section title="What we collect">
        <ul className="flex flex-col gap-1.5">
          <li>Users: id, username/tag, avatar, status, custom status and activity, plus a log of changes.</li>
          <li>Memberships: who is on a server, when they joined, their roles.</li>
          <li>Messages: id, author, channel, timestamp and whether it had an attachment. The text is stored only if a server admin opts in.</li>
          <li>Voice states: channel, mute/deafen, camera and streaming, with a timestamp.</li>
          <li>Servers: name, description, channels and roles, with a log of changes.</li>
          <li>AI memory: per-member, per-server notes and short conversation history.</li>
        </ul>
        <p>
          The bot uses the privileged intents MessageContent, GuildPresences and
          GuildMembers. It never sells data and only shows it to the server&apos;s own
          administrators.
        </p>
      </Section>

      <Section title="Why we process it">
        <p>
          To show the administrators of a server its activity, member growth and AI
          summaries (GDPR art. 6(1)(f), the legitimate interest of the server&apos;s
          community in running and moderating it). Dashboard sign-in and security
          logging rely on art. 6(1)(b) and (f).
        </p>
      </Section>

      <Section title="Who can see it">
        <p>
          Only the administrators of a server see that server&apos;s data on the dashboard.
          Message text, when enabled, is visible only to those administrators.
        </p>
      </Section>

      <Section title="Retention">
        <ul className="flex flex-col gap-1.5">
          <li>Messages (records and, if enabled, text): 365 days by default, configurable by the server admins (1 to 365 days). Text is off by default and stored only if an admin opts in. AI conversation memory: 30 days.</li>
          <li>Voice states: 7 days.</li>
          <li>Change logs: 14 days.</li>
          <li>User / guild / membership records: kept while the bot is on the server.</li>
        </ul>
        <p>A daily job deletes data older than these limits.</p>
      </Section>

      <Section title="Your choices">
        <ul className="flex flex-col gap-1.5">
          <li><code className="chip">/privacy</code>: see this summary in Discord.</li>
          <li><code className="chip">/forget-me</code>: delete your data on a server and stop being tracked there.</li>
          <li><code className="chip">/forget</code>: clear the AI&apos;s memory of you on a server.</li>
          <li>Removing Guildseer from a server deletes all of that server&apos;s data.</li>
        </ul>
      </Section>

      <Section title="Where the data lives">
        <p>
          In a self-hosted PostgreSQL/TimescaleDB database and Redis cache, operated by the
          data controller. The AI summary feature sends aggregated numbers (never message
          text) to Google Gemini; when the AI is off, nothing is sent.
        </p>
      </Section>

      <Section title="Recipients">
        <ul className="flex flex-col gap-1.5">
          <li>Discord, the source of the data and the platform the bot runs on.</li>
          <li>Google Gemini, only for AI features: aggregated numbers and, when you ask, your notes; never message text. When the AI is off, nothing is sent.</li>
          <li>Cloudflare, which carries the dashboard traffic and keeps network, security and access logs with IP addresses.</li>
        </ul>
        <p>Nothing is sold, and there are no analytics or advertising trackers.</p>
      </Section>

      <Section title="Contact and complaints">
        <p>
          Contact the data controller at <a href="mailto:privacy@ksztabert.eu" className="underline">privacy@ksztabert.eu</a> to
          access, correct or delete your data, or to object to its use. You may also
          complain to the Prezes Urzędu Ochrony Danych Osobowych, ul. Stawki 2, 00-193
          Warszawa, <a href="https://uodo.gov.pl" className="underline">uodo.gov.pl</a>.
        </p>
      </Section>

      <p className="text-fg-faint">Last updated: 29 November 2026</p>
    </Legal>
  )
}
