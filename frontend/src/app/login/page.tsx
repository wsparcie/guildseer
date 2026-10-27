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
    <main className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-full max-w-sm rounded-lg border p-8 text-center space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">SOGGA Bot</h1>
          <p className="text-sm text-gray-500 mt-1">Discord analytics dashboard</p>
        </div>
        {message && (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{message}</p>
        )}
        {/* A plain link: /auth/discord answers with a redirect to Discord. */}
        <a
          href="/auth/discord"
          className="block w-full rounded-md bg-[#5865F2] px-4 py-2 font-medium text-white hover:bg-[#4752c4]"
        >
          Log in with Discord
        </a>
      </div>
    </main>
  )
}
