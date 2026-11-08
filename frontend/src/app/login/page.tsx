import { PixelLogo } from '@/components/PixelLogo'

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
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-md flex-col items-center gap-8">
        <PixelLogo className="h-28 w-28 drop-shadow-[0_0_24px_rgba(93,214,0,0.45)] sm:h-32 sm:w-32" />
        <section className="nes-container is-dark with-title flex w-full flex-col items-center gap-6 text-center">
          <h1 className="title">Why So Serious?</h1>
          <p className="hud-label text-ion">Clown Prince Analytics</p>
          <p className="text-nes-muted">Discord activity tracker</p>
          {message && <p className="nes-text is-error font-semibold">{message}</p>}
          {/* A plain link: /auth/discord answers with a redirect to Discord. */}
          <a href="/auth/discord" className="nes-btn is-primary w-full no-underline">
            Join With Discord
          </a>
          <p className="animate-pulse font-display text-sm tracking-[0.2em] text-nes-muted">
            Awaiting the punchline...
          </p>
        </section>
        <div className="hazard-tape h-2 w-40 opacity-80" aria-hidden />
      </div>
    </main>
  )
}
