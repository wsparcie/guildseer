import { Emblem } from '@/components/Emblem'

const ERRORS: Record<string, string> = {
  forbidden: 'This Discord account is not allowed to use the dashboard.',
  state: 'The login link expired or was opened in another browser. Try again.',
  failed: 'Discord login failed. Try again.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const message = error ? (ERRORS[error] ?? ERRORS.failed) : null

  return (
    <main className="flex min-h-screen items-start justify-center px-4 pt-[14vh] pb-10">
      <section className="panel flex w-full max-w-sm flex-col items-center gap-6 px-8 py-9 text-center">
        <Emblem className="h-14 w-14 text-fg" />
        <div className="flex flex-col items-center gap-2">
          <h1 className="wordmark text-2xl">Arkham Archive</h1>
          <p className="eyebrow">Discord activity</p>
        </div>
        <div className="rule w-full" aria-hidden />
        <p className="text-sm text-fg-muted">
          Restricted access. Sign in with an authorised Discord account.
        </p>
        {message && (
          <p className="w-full rounded-[5px] border border-crimson/40 bg-crimson/10 px-3 py-2 text-sm text-crimson">
            {message}
          </p>
        )}
        {/* A plain link: /auth/discord answers with a redirect to Discord. */}
        <a href="/auth/discord" className="btn btn-primary w-full py-2.5">
          Sign in with Discord
        </a>
      </section>
    </main>
  )
}
