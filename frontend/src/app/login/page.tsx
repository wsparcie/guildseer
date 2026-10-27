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
      <div className="flex w-full max-w-md flex-col items-center gap-10">
        <PixelLogo className="w-64 sm:w-80" />
        <section className="nes-container is-dark with-title flex w-full flex-col items-center gap-6 text-center">
          <h1 className="title">Dashboard</h1>
          <p>Discord activity tracker</p>
          {message && <p className="nes-text is-error">{message}</p>}
          {/* A plain link: /auth/discord answers with a redirect to Discord. */}
          <a href="/auth/discord" className="nes-btn is-primary w-full no-underline">
            Log in with Discord
          </a>
          <p className="animate-pulse font-pixel text-[0.6rem] text-nes-muted">Press start</p>
        </section>
      </div>
    </main>
  )
}
