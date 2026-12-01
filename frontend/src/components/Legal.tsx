import Link from 'next/link'

export function Legal({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 pt-12 pb-40 sm:px-6">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-fg-faint hover:text-fg">
          ← Guildseer
        </Link>
        <h1 className="wordmark text-3xl">{title}</h1>
        <div className="rule w-full" aria-hidden />
      </header>
      <div className="flex flex-col gap-6 text-sm leading-relaxed text-fg-muted">
        {children}
      </div>
    </main>
  )
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="panel-title">{title}</h2>
      {children}
    </section>
  )
}
