import type { Metadata } from 'next'
import { Legal, Section } from '@/components/Legal'

export const metadata: Metadata = {
  title: 'Guildseer: Terms of Service',
  robots: { index: false, follow: false },
}

export default function TermsPage() {
  return (
    <Legal title="Terms of Service">
      <p>
        By inviting Guildseer to your Discord server, or using the dashboard, you agree to
        these terms.
      </p>

      <Section title="The service">
        <p>
          Guildseer is a private Discord analytics bot. It records activity on servers it is
          invited to and shows statistics and AI summaries to the server&apos;s
          administrators.
        </p>
      </Section>

      <Section title="Your responsibilities">
        <ul className="flex flex-col gap-1.5">
          <li>Only invite Guildseer where you are allowed to, and tell members activity is recorded (Guildseer posts a notice when it joins).</li>
          <li>Respect Discord&apos;s Developer Terms and Developer Policy, including privileged-intent requirements.</li>
          <li>Do not use Guildseer to sell, share or otherwise exploit members&apos; data.</li>
        </ul>
      </Section>

      <Section title="Access to data">
        <p>
          The dashboard shows a server&apos;s data only to users who manage that server. You
          may not use your access to view another community&apos;s data.
        </p>
      </Section>

      <Section title="Fair use of the AI">
        <p>
          The AI features are rate-limited. Do not abuse them or try to extract another
          member&apos;s data you are not allowed to see.
        </p>
      </Section>

      <Section title="Data deletion">
        <ul className="flex flex-col gap-1.5">
          <li>Members can delete their own data with <code className="chip">/forget-me</code>.</li>
          <li>Removing Guildseer from a server deletes that server&apos;s data automatically.</li>
          <li>To request deletion of everything, contact the operator (see the Privacy Policy).</li>
        </ul>
      </Section>

      <Section title="No warranty">
        <p>
          Guildseer is provided &quot;as is&quot;, without warranty of any kind. The operator is not
          liable for any loss arising from its use.
        </p>
      </Section>

      <Section title="Changes">
        <p>These terms may change; continued use after a change means you accept the new terms.</p>
      </Section>

      <p className="text-fg-faint">Last updated: 29 November 2026</p>
    </Legal>
  )
}
